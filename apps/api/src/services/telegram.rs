//! Telegram: prove a player really is in the Valor group, then record it on-chain.
//!
//! The flow (handlers/telegram.rs drives it):
//!   1. The app asks for a link: we store a one-time nonce for the wallet and hand back
//!      `https://t.me/<bot>?start=<nonce>`.
//!   2. The player taps it and presses Start. Telegram sends the bot `/start <nonce>` with
//!      the sender's Telegram user id, which is how an account gets tied to a wallet. Only
//!      Telegram can say who sent a message, so nobody can claim someone else's account.
//!   3. We ask Telegram (`getChatMember`) whether that account is in the group. If so the
//!      wallet is verified and a `telegram_join` record is issued for the player's own
//!      wallet to send (the same signed-record outbox as everything else, player only).
//!
//! Switched on by TELEGRAM_BOT_TOKEN + TELEGRAM_BOT_USERNAME. Off, the app just links to
//! the group as before.
//!
//! Env: TELEGRAM_BOT_TOKEN, TELEGRAM_BOT_USERNAME, TELEGRAM_CHAT_ID (default `@playvalor`;
//! the bot must be a member, and an admin for a large group), TELEGRAM_WEBHOOK_SECRET,
//! TELEGRAM_WEBHOOK_URL (the public https URL of POST /telegram/webhook; registered at boot).

use ethers::types::Address;
use serde_json::{json, Value};

use crate::services::chain::ChainWriter;
use crate::services::outbox;

/// What the `mode` of the on-chain AttemptStarted record says.
pub const MODE: &str = "telegram_join";

#[derive(Clone)]
pub struct Config {
    token: String,
    pub bot_username: String,
    chat_id: String,
    pub webhook_secret: Option<String>,
    /// Where the Bot API lives. Only tests point this elsewhere (TELEGRAM_API_BASE).
    api_base: String,
}

impl Config {
    pub fn from_env() -> Option<Self> {
        let get = |k: &str| std::env::var(k).ok().map(|v| v.trim().to_string()).filter(|v| !v.is_empty());
        Some(Self {
            token: get("TELEGRAM_BOT_TOKEN")?,
            bot_username: get("TELEGRAM_BOT_USERNAME")?.trim_start_matches('@').to_string(),
            chat_id: get("TELEGRAM_CHAT_ID").unwrap_or_else(|| "@playvalor".to_string()),
            webhook_secret: get("TELEGRAM_WEBHOOK_SECRET"),
            api_base: get("TELEGRAM_API_BASE").unwrap_or_else(|| "https://api.telegram.org".to_string()),
        })
    }

    pub fn deep_link(&self, nonce: &str) -> String {
        format!("https://t.me/{}?start={}", self.bot_username, nonce)
    }

    /// One Bot API call. Errors never carry the URL: it contains the bot token.
    async fn call(&self, method: &str, body: Value) -> Result<Value, String> {
        let res = reqwest::Client::builder()
            .timeout(std::time::Duration::from_secs(10))
            .build()
            .map_err(|e| e.without_url().to_string())?
            .post(format!("{}/bot{}/{}", self.api_base, self.token, method))
            .json(&body)
            .send()
            .await
            .map_err(|e| format!("telegram {} failed: {}", method, e.without_url()))?;
        let v: Value = res.json().await.map_err(|e| format!("telegram {} bad reply: {}", method, e.without_url()))?;
        if v.get("ok").and_then(|o| o.as_bool()) == Some(true) {
            Ok(v.get("result").cloned().unwrap_or(Value::Null))
        } else {
            Err(format!("telegram {}: {}", method, v.get("description").and_then(|d| d.as_str()).unwrap_or("error")))
        }
    }

    /// Is this Telegram account in the group right now?
    pub async fn is_member(&self, user_id: i64) -> Result<bool, String> {
        let r = self.call("getChatMember", json!({"chat_id": self.chat_id, "user_id": user_id})).await?;
        Ok(member_status(&r))
    }

    pub async fn send(&self, chat_id: i64, text: &str) {
        if let Err(e) = self.call("sendMessage", json!({"chat_id": chat_id, "text": text})).await {
            tracing::warn!("{}", e);
        }
    }

    /// Point Telegram at our webhook. Idempotent; called once at boot.
    pub async fn register_webhook(&self, url: &str) -> Result<(), String> {
        let mut body = json!({"url": url, "allowed_updates": ["message"], "drop_pending_updates": false});
        if let Some(s) = &self.webhook_secret { body["secret_token"] = json!(s); }
        self.call("setWebhook", body).await.map(|_| ())
    }
}

/// A `getChatMember` result: in the group, or not. A restricted user is in it only while
/// `is_member` says so.
pub fn member_status(result: &Value) -> bool {
    match result.get("status").and_then(|s| s.as_str()) {
        Some("creator") | Some("administrator") | Some("member") => true,
        Some("restricted") => result.get("is_member").and_then(|m| m.as_bool()).unwrap_or(false),
        _ => false,
    }
}

/// Pulls the `/start` parameter out of a message text. Telegram only allows
/// [A-Za-z0-9_-] there, so anything else is not one of ours.
pub fn start_param(text: &str) -> Option<&str> {
    let rest = text.strip_prefix("/start")?;
    let p = rest.trim();
    (!p.is_empty() && p.len() <= 64 && p.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')).then_some(p)
}

/// Issue the on-chain record for a verified wallet, once. The player's own wallet sends it:
/// no relay, valid long enough to wait for them. Called when they verify, and whenever their
/// outbox is read, so someone verified before the contract upgrade still gets theirs.
pub async fn issue_record(db: &sqlx::PgPool, chain: &ChainWriter, wallet: &str) {
    if !chain.signed_records_live() { return; }
    let Ok(player) = wallet.parse::<Address>() else { return };
    let verified: bool = sqlx::query_scalar("SELECT verified_at IS NOT NULL FROM telegram_links WHERE wallet_address = $1")
        .bind(wallet).fetch_optional(db).await.ok().flatten().unwrap_or(false);
    if !verified { return; }
    let id = ethers::utils::keccak256(format!("{}:{}", MODE, wallet).as_bytes());
    let exists: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM onchain_outbox WHERE kind = 'attempt' AND record_id = $1)")
        .bind(format!("0x{}", hex::encode(id))).fetch_one(db).await.unwrap_or(true);
    if exists { return; }
    let tx = chain.sign_attempt_player_only(id, player, MODE);
    outbox::issue_after(
        db, &tx, wallet,
        json!({"player_sends": true, "player_only": true, "telegram": true}),
        outbox::PLAYER_ONLY_SECS,
    ).await;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn member_statuses() {
        for (s, want) in [("creator", true), ("administrator", true), ("member", true), ("left", false), ("kicked", false)] {
            assert_eq!(member_status(&json!({"status": s})), want, "{s}");
        }
        assert!(member_status(&json!({"status": "restricted", "is_member": true})));
        assert!(!member_status(&json!({"status": "restricted", "is_member": false})));
        assert!(!member_status(&json!({})));
    }

    #[test]
    fn start_params_are_strict() {
        assert_eq!(start_param("/start abc123_-X"), Some("abc123_-X"));
        assert_eq!(start_param("/start"), None);
        assert_eq!(start_param("/start    "), None);
        assert_eq!(start_param("hello"), None);
        assert_eq!(start_param("/start a b"), None);
        assert_eq!(start_param("/start ../etc"), None);
        assert_eq!(start_param(&format!("/start {}", "a".repeat(65))), None);
    }

    #[test]
    fn deep_link_names_the_bot() {
        let c = Config { token: "t".into(), bot_username: "ValorBot".into(), chat_id: "@x".into(), webhook_secret: None, api_base: String::new() };
        assert_eq!(c.deep_link("n1"), "https://t.me/ValorBot?start=n1");
    }

    /// A one-reply HTTP server standing in for the Bot API.
    async fn fake_bot_api(reply: &'static str) -> String {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move {
            loop {
                let Ok((mut sock, _)) = listener.accept().await else { return };
                tokio::spawn(async move {
                    let mut buf = vec![0u8; 8192];
                    let _ = sock.read(&mut buf).await;
                    let res = format!("HTTP/1.1 200 OK\r\ncontent-type: application/json\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{}", reply.len(), reply);
                    let _ = sock.write_all(res.as_bytes()).await;
                });
            }
        });
        format!("http://{}", addr)
    }

    fn cfg_at(base: String) -> Config {
        Config { token: "SECRET-TOKEN".into(), bot_username: "ValorBot".into(), chat_id: "@playvalor".into(), webhook_secret: None, api_base: base }
    }

    #[tokio::test]
    async fn is_member_reads_the_bot_api_reply() {
        let yes = cfg_at(fake_bot_api(r#"{"ok":true,"result":{"status":"member","user":{"id":7}}}"#).await);
        assert_eq!(yes.is_member(7).await, Ok(true));
        let left = cfg_at(fake_bot_api(r#"{"ok":true,"result":{"status":"left"}}"#).await);
        assert_eq!(left.is_member(7).await, Ok(false));
    }

    #[tokio::test]
    async fn bot_api_errors_surface_and_never_leak_the_token() {
        let bad = cfg_at(fake_bot_api(r#"{"ok":false,"description":"Bad Request: chat not found"}"#).await);
        let err = bad.is_member(7).await.unwrap_err();
        assert!(err.contains("chat not found"), "{err}");
        assert!(!err.contains("SECRET-TOKEN"));
        // Nothing listening: the transport error must not carry the URL (it holds the token).
        let down = cfg_at("http://127.0.0.1:1".to_string());
        let err = down.is_member(7).await.unwrap_err();
        assert!(!err.contains("SECRET-TOKEN"), "{err}");
    }
}

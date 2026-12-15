//! Telegram verification endpoints. See services/telegram.rs for the whole flow.

use actix_web::{web, HttpRequest, HttpResponse};
use serde_json::{json, Value};
use uuid::Uuid;

use crate::services::telegram::{self, Config};
use crate::utils::normalize_wallet;
use crate::AppState;

#[derive(sqlx::FromRow)]
struct Link {
    telegram_user_id: Option<i64>,
    verified: bool,
    tx_hash: Option<String>,
    recently_checked: bool,
}

async fn load(db: &sqlx::PgPool, wallet: &str) -> Option<Link> {
    sqlx::query_as::<_, Link>(
        "SELECT telegram_user_id, verified_at IS NOT NULL AS verified, tx_hash,
                COALESCE(last_check_at > now() - interval '3 seconds', false) AS recently_checked
         FROM telegram_links WHERE wallet_address = $1",
    )
    .bind(wallet).fetch_optional(db).await.ok().flatten()
}

fn status_of(link: &Option<Link>) -> &'static str {
    match link {
        Some(l) if l.verified => "verified",
        Some(l) if l.telegram_user_id.is_some() => "linked",
        _ => "none",
    }
}

fn status_json(cfg: &Option<Config>, link: &Option<Link>) -> Value {
    json!({
        "enabled": cfg.is_some(),
        "status": status_of(link),
        "tx_hash": link.as_ref().and_then(|l| l.tx_hash.clone()),
    })
}

// ── GET /players/{wallet}/telegram ───────────────────────────────────────────
pub async fn status(req: HttpRequest, state: web::Data<AppState>, path: web::Path<String>) -> HttpResponse {
    let wallet = normalize_wallet(&path.into_inner());
    if let Err(resp) = crate::auth::verify_player_token(&req, &wallet) { return resp; }
    HttpResponse::Ok().json(status_json(&Config::from_env(), &load(&state.db, &wallet).await))
}

// ── POST /players/{wallet}/telegram/link ─────────────────────────────────────
// Starts verification: a one-time link into the bot. Nothing is created for a wallet that
// is already linked, so tapping twice never strands someone.
pub async fn link(req: HttpRequest, state: web::Data<AppState>, path: web::Path<String>) -> HttpResponse {
    let wallet = normalize_wallet(&path.into_inner());
    if let Err(resp) = crate::auth::verify_player_token(&req, &wallet) { return resp; }
    let Some(cfg) = Config::from_env() else {
        return HttpResponse::ServiceUnavailable().json(json!({"error": "Telegram verification is not switched on"}));
    };
    let existing = load(&state.db, &wallet).await;
    if status_of(&existing) != "none" {
        return HttpResponse::Ok().json(status_json(&Some(cfg), &existing));
    }
    let nonce = Uuid::new_v4().simple().to_string();
    let saved = sqlx::query(
        "INSERT INTO telegram_links (wallet_address, nonce, nonce_expires_at)
         VALUES ($1, $2, now() + interval '30 minutes')
         ON CONFLICT (wallet_address) DO UPDATE
           SET nonce = $2, nonce_expires_at = now() + interval '30 minutes'
           WHERE telegram_links.telegram_user_id IS NULL",
    )
    .bind(&wallet).bind(&nonce).execute(&state.db).await;
    if let Err(e) = saved {
        tracing::error!("telegram link failed for {}: {}", wallet, e);
        return HttpResponse::InternalServerError().json(json!({"error": "Database error"}));
    }
    let mut out = status_json(&Some(cfg.clone()), &existing);
    out["deep_link"] = json!(cfg.deep_link(&nonce));
    HttpResponse::Ok().json(out)
}

/// Mark a wallet verified and issue its on-chain record. Safe to repeat.
async fn mark_verified(state: &AppState, wallet: &str) {
    let _ = sqlx::query("UPDATE telegram_links SET verified_at = now() WHERE wallet_address = $1 AND verified_at IS NULL")
        .bind(wallet).execute(&state.db).await;
    if let Some(chain) = state.chain.as_ref() { telegram::issue_record(&state.db, chain, wallet).await; }
}

// ── POST /players/{wallet}/telegram/verify ───────────────────────────────────
// "I have joined": asks Telegram whether the linked account is in the group.
pub async fn verify(req: HttpRequest, state: web::Data<AppState>, path: web::Path<String>) -> HttpResponse {
    let wallet = normalize_wallet(&path.into_inner());
    if let Err(resp) = crate::auth::verify_player_token(&req, &wallet) { return resp; }
    let Some(cfg) = Config::from_env() else {
        return HttpResponse::ServiceUnavailable().json(json!({"error": "Telegram verification is not switched on"}));
    };
    let link = load(&state.db, &wallet).await;
    let Some(l) = link.as_ref() else {
        return HttpResponse::Ok().json(status_json(&Some(cfg), &link));
    };
    if l.verified {
        // Verified before the contract upgrade? The record is issued now.
        mark_verified(&state, &wallet).await;
        return HttpResponse::Ok().json(status_json(&Some(cfg), &link));
    }
    let Some(user_id) = l.telegram_user_id else {
        return HttpResponse::Ok().json(status_json(&Some(cfg), &link));
    };
    if l.recently_checked {
        return HttpResponse::Ok().json(status_json(&Some(cfg), &link));
    }
    let _ = sqlx::query("UPDATE telegram_links SET last_check_at = now() WHERE wallet_address = $1")
        .bind(&wallet).execute(&state.db).await;
    match cfg.is_member(user_id).await {
        Ok(true) => mark_verified(&state, &wallet).await,
        Ok(false) => {}
        Err(e) => {
            tracing::warn!("{}", e);
            return HttpResponse::BadGateway().json(json!({"error": "Could not reach Telegram. Try again in a moment."}));
        }
    }
    HttpResponse::Ok().json(status_json(&Some(cfg), &load(&state.db, &wallet).await))
}

/// Equal without leaking where they differ.
fn same_secret(a: &str, b: &str) -> bool {
    a.len() == b.len() && a.bytes().zip(b.bytes()).fold(0u8, |acc, (x, y)| acc | (x ^ y)) == 0
}

// ── POST /telegram/webhook ───────────────────────────────────────────────────
// Telegram calls this for every message to the bot. Its proof is the secret token header
// Telegram echoes back (set when the webhook was registered), so the route is open at the gate.
pub async fn webhook(req: HttpRequest, state: web::Data<AppState>, body: web::Json<Value>) -> HttpResponse {
    let Some(cfg) = Config::from_env() else { return HttpResponse::NotFound().finish() };
    if let Some(want) = cfg.webhook_secret.as_deref() {
        let got = req.headers().get("x-telegram-bot-api-secret-token").and_then(|h| h.to_str().ok()).unwrap_or("");
        if !same_secret(want, got) { return HttpResponse::Unauthorized().finish(); }
    }
    handle_message(&state, &cfg, &body).await;
    // Always 200: Telegram would otherwise resend the same update.
    HttpResponse::Ok().finish()
}

async fn handle_message(state: &AppState, cfg: &Config, update: &Value) {
    let msg = &update["message"];
    let (Some(text), Some(user_id), Some(chat_id)) =
        (msg["text"].as_str(), msg["from"]["id"].as_i64(), msg["chat"]["id"].as_i64()) else { return };
    // Only a private chat with the bot counts; never act on group chatter.
    if msg["chat"]["type"].as_str() != Some("private") { return; }
    if !text.starts_with("/start") { return; }
    let Some(nonce) = telegram::start_param(text) else {
        cfg.send(chat_id, "Open Valor, go to your Profile and tap \"Verify on Telegram\". It brings you back here.").await;
        return;
    };

    let linked = sqlx::query_scalar::<_, String>(
        "UPDATE telegram_links
         SET telegram_user_id = $2, linked_at = now(), nonce = NULL, nonce_expires_at = NULL
         WHERE nonce = $1 AND nonce_expires_at > now() AND telegram_user_id IS NULL
         RETURNING wallet_address",
    )
    .bind(nonce).bind(user_id).fetch_optional(&state.db).await;
    let wallet = match linked {
        Ok(Some(w)) => w,
        Ok(None) => {
            cfg.send(chat_id, "That link has expired or was already used. Open Valor and tap \"Verify on Telegram\" again.").await;
            return;
        }
        Err(e) if e.as_database_error().map(|d| d.is_unique_violation()).unwrap_or(false) => {
            cfg.send(chat_id, "This Telegram account is already linked to a Valor wallet.").await;
            return;
        }
        Err(e) => {
            tracing::error!("telegram link update failed: {}", e);
            return;
        }
    };

    match cfg.is_member(user_id).await {
        Ok(true) => {
            mark_verified(state, &wallet).await;
            cfg.send(chat_id, "Verified. You are in the Valor group. Go back to the app: your Telegram join is recorded on-chain from your wallet.").await;
        }
        Ok(false) => {
            cfg.send(chat_id, "Linked. Now join the Valor group (t.me/playvalor), then tap \"Check\" in the app.").await;
        }
        Err(e) => {
            tracing::warn!("{}", e);
            cfg.send(chat_id, "Linked. Join the Valor group (t.me/playvalor), then tap \"Check\" in the app.").await;
        }
    }
}

/// Registers the webhook with Telegram at boot, when everything it needs is configured.
pub async fn register_webhook_at_boot() {
    let (Some(cfg), Ok(url)) = (Config::from_env(), std::env::var("TELEGRAM_WEBHOOK_URL")) else { return };
    match cfg.register_webhook(url.trim()).await {
        Ok(()) => tracing::info!("telegram webhook registered"),
        Err(e) => tracing::warn!("telegram webhook registration failed: {}", e),
    }
}

#[cfg(test)]
mod tests {
    use super::same_secret;

    #[test]
    fn secrets_compare_exactly() {
        assert!(same_secret("abc", "abc"));
        assert!(!same_secret("abc", "abd"));
        assert!(!same_secret("abc", "abcd"));
        assert!(!same_secret("", "x"));
    }
}

//! Community membership on-chain.
//!
//! Joining, switching or leaving a community is a transaction the PLAYER's own wallet
//! sends to `ValorGameRecord.recordCommunityChangeSigned`. The flow:
//!
//!   1. The join / leave handler changes `group_members` (still the source of truth for
//!      locks, boards and battles) and calls `record_change`, which logs the change in
//!      `group_changes` and issues a backend-signed record into the outbox.
//!   2. The web app picks it up like any outbox record and the player's wallet sends it
//!      first, via the in-app "Sign" banner (one tap, no separate relay prompt).
//!   3. Unlike most records the player gets a long head start — `COMMUNITY_RELAY_GRACE_SECS`,
//!      not the usual few minutes — before the relay sends the very same signed record on
//!      their behalf (see `outbox::settle`), so a join or leave is never left permanently
//!      unrecorded on-chain just because a wallet never got around to signing it.
//!
//! A record carries the player's whole new state (a slug, "" = none) and a rising `seq`,
//! so the chain never needs the history: a newer record replaces an unsent older one
//! (leave then join = one transaction), a late older one is rejected on-chain, and a
//! missing one blocks nothing.

use ethers::types::Address;
use serde_json::json;
use uuid::Uuid;

use crate::services::chain::{ChainWriter, SignedKind};
use crate::services::outbox;

fn hex32(b: [u8; 32]) -> String { format!("0x{}", hex::encode(b)) }

/// The on-chain record id of a membership change: unique per change, so leaving and
/// rejoining the same community is a fresh record, never a replay.
pub fn record_id(change_id: Uuid) -> [u8; 32] {
    ethers::utils::keccak256(format!("community:{}", change_id).as_bytes())
}

/// Log a membership change (`slug` = "" for leaving) and issue its record. Safe to call
/// when the chain is off or not upgraded: the change is still logged, and the record is
/// issued later by `issue_latest` once community records go live.
pub async fn record_change(db: &sqlx::PgPool, chain: Option<&ChainWriter>, wallet: &str, slug: &str) {
    let logged = sqlx::query("INSERT INTO group_changes (wallet_address, group_slug) VALUES ($1, $2)")
        .bind(wallet).bind(slug.to_lowercase())
        .execute(db).await;
    if let Err(e) = logged {
        tracing::error!("community change log failed for {}: {}", wallet, e);
        return;
    }
    if let Some(chain) = chain { issue_latest(db, chain, wallet).await; }
}

/// Issue the record for this wallet's latest membership change, if it has none yet.
/// Called after every change, and whenever the player's outbox is read, so existing
/// members (and changes made before the contract upgrade) catch up on their own.
pub async fn issue_latest(db: &sqlx::PgPool, chain: &ChainWriter, wallet: &str) {
    if !chain.signed_records_live() || !chain.community_live() { return; }
    let Ok(player) = wallet.parse::<Address>() else { return };
    let latest: Option<(Uuid, i64, String)> = sqlx::query_as(
        "SELECT id, seq, group_slug FROM group_changes WHERE wallet_address = $1 ORDER BY seq DESC LIMIT 1",
    ).bind(wallet).fetch_optional(db).await.ok().flatten();
    let Some((change_id, seq, slug)) = latest else { return };

    let id = record_id(change_id);
    let exists: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM onchain_outbox WHERE kind = 'community' AND record_id = $1)")
        .bind(hex32(id)).fetch_one(db).await.unwrap_or(true);
    if exists { return; }

    // Older records that were never sent are replaced by this one: it carries the whole
    // state, so sending them first would only be extra transactions.
    let _ = sqlx::query(
        "UPDATE onchain_outbox SET status = 'failed', last_error = 'superseded by a newer community change'
         WHERE kind = 'community' AND wallet = $1 AND status = 'issued'",
    ).bind(wallet).execute(db).await;

    // Leaving a community the chain never heard about needs no transaction.
    if slug.is_empty() {
        let on_chain: bool = sqlx::query_scalar(
            "SELECT EXISTS(SELECT 1 FROM onchain_outbox WHERE kind = 'community' AND wallet = $1
                           AND status IN ('player_sent', 'landed', 'relayed'))",
        ).bind(wallet).fetch_one(db).await.unwrap_or(false);
        if !on_chain { return; }
    }

    let tx = chain.sign_community(id, player, &slug, seq.max(0) as u64);
    debug_assert_eq!(tx.kind, SignedKind::Community);
    // `player_sends` makes an external wallet show its one-tap "Sign" banner instead of
    // handing the record straight to the relay; the long grace period gives the player's
    // own wallet first chance before the relay falls back to sending it instead.
    outbox::issue_after(
        db, &tx, wallet,
        json!({"player_sends": true, "change_id": change_id.to_string(), "slug": slug}),
        outbox::COMMUNITY_RELAY_GRACE_SECS,
    ).await;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn record_ids_are_unique_per_change() {
        let a = Uuid::new_v4();
        let b = Uuid::new_v4();
        assert_ne!(record_id(a), record_id(b));
        assert_eq!(record_id(a), record_id(a));
    }
}

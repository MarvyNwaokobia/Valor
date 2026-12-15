-- Telegram verification (2026-12-15)
--
-- A player proves they are really in the Valor Telegram group: they tap a deep link to the
-- bot (`/start <nonce>`), which ties their Telegram account to their wallet, then the API
-- asks Telegram (getChatMember) whether that account is in the group. Verified players get
-- a `telegram_join` record their own wallet sends on-chain (services/telegram.rs).
--
-- One Telegram account per wallet and one wallet per Telegram account, so a record cannot
-- be farmed with extra wallets. The Telegram user id never goes on-chain.
CREATE TABLE IF NOT EXISTS telegram_links (
    wallet_address   TEXT PRIMARY KEY,
    nonce            TEXT UNIQUE,                 -- the /start parameter; cleared once used
    nonce_expires_at TIMESTAMPTZ,
    telegram_user_id BIGINT UNIQUE,               -- set when the bot receives the nonce
    linked_at        TIMESTAMPTZ,
    verified_at      TIMESTAMPTZ,                 -- set once getChatMember says they are in the group
    last_check_at    TIMESTAMPTZ,                 -- throttles /verify
    tx_hash          TEXT,                        -- the player's on-chain record, once it lands
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

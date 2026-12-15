-- Community membership on-chain (2026-12-15)
--
-- Every join, switch or leave is a record the PLAYER's own wallet sends to
-- ValorGameRecord.recordCommunityChangeSigned (see services/community.rs). This table is
-- the log those records are made from: `seq` is the rising per-player number the contract
-- checks (a late older record can never undo a newer one), `group_slug` is the player's
-- whole new state ('' = left), and `tx_hash` is filled in once the record lands.
--
-- group_members stays the source of truth for locks, boards and battles; the chain is a
-- verifiable mirror of it, not a gate on it.
CREATE TABLE IF NOT EXISTS group_changes (
    id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    seq            BIGSERIAL NOT NULL UNIQUE,
    wallet_address TEXT NOT NULL,
    group_slug     TEXT NOT NULL DEFAULT '',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    tx_hash        TEXT,
    tx_sent_by     TEXT
);

CREATE INDEX IF NOT EXISTS idx_group_changes_wallet ON group_changes (wallet_address, seq DESC);

-- Everyone already in a community gets one entry for it, so their record is issued the
-- next time they open the app and the chain catches up without anyone rejoining.
INSERT INTO group_changes (wallet_address, group_slug, created_at)
SELECT m.wallet_address, LOWER(g.slug), m.joined_at
FROM group_members m
JOIN player_groups g ON g.id = m.group_id
WHERE NOT EXISTS (SELECT 1 FROM group_changes c WHERE c.wallet_address = m.wallet_address)
ORDER BY m.joined_at;

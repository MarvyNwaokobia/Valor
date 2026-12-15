-- Five new consumables: Medkit, Smoke Grenade, Flashbang, Ammo Crate, Breaching
-- Charge (on_chain_id 37-41). Sold OFF-CHAIN at first (on_chain_id NULL —
-- registering a new on-chain item needs the Safe, same constraint
-- add_class_guns.sql hit), but CHARGED like the class guns: see the
-- `category == "consumable"` arm added to `charges_offchain` in
-- handlers/items.rs. The player-payments relay takes the price in G$ even
-- though there's no on-chain listing yet.
--
-- Once contracts/script/RegisterConsumables.s.sol runs through the Safe,
-- a follow-up migration (mirroring add_class_guns_onchain.sql) points these
-- five rows at their on_chain_id and the Celoscan tx becomes the deliverable's
-- evidence. Until then this ships the items; it does not register anything.
--
-- Unlike the class guns (permanent 1-of-each ownership via `inventory`),
-- these are meant to be used up during a run. That consumption path (a
-- loadout-screen pick, per-run limits, the ranked-mode lock) is a separate
-- piece of work — this migration only gets the items themselves priced,
-- described and ready to register.

ALTER TABLE items DROP CONSTRAINT IF EXISTS items_category_check;
ALTER TABLE items ADD CONSTRAINT items_category_check
  CHECK (category = ANY (ARRAY['weapon','shield','booster','cosmetic','ammo','attachment','gear','consumable']));

INSERT INTO items (
    id, on_chain_id, name, description, rarity, category,
    stat_boost, price_g, image_url, layer_type, layer_asset_url,
    total_supply, remaining_supply, weapon_stats
) VALUES
  ('eeee0001-eeee-4eee-8eee-eeeeeeeee001'::uuid, NULL, 'Medkit',
   'Full heal mid-run — the only way to repair HP outside of a fresh deploy.',
   'common', 'consumable', 40, 50.00000000, '', NULL, NULL, NULL, NULL,
   '{"consumable_id": "medkit", "effect": "heal", "amount": 40}'::jsonb),
  ('eeee0002-eeee-4eee-8eee-eeeeeeeee002'::uuid, NULL, 'Smoke Grenade',
   'Pops a wall of cover — breaks enemy line of sight for a few seconds.',
   'common', 'consumable', 0, 40.00000000, '', NULL, NULL, NULL, NULL,
   '{"consumable_id": "smoke_grenade", "effect": "cover", "durationSec": 6}'::jsonb),
  ('eeee0003-eeee-4eee-8eee-eeeeeeeee003'::uuid, NULL, 'Flashbang',
   'Blinds and staggers everyone caught in the flash — you included, if you are not looking away.',
   'rare', 'consumable', 0, 70.00000000, '', NULL, NULL, NULL, NULL,
   '{"consumable_id": "flashbang", "effect": "blind", "durationSec": 3}'::jsonb),
  ('eeee0004-eeee-4eee-8eee-eeeeeeeee004'::uuid, NULL, 'Ammo Crate',
   'Tops reserve ammo back to full on every weapon you are carrying.',
   'common', 'consumable', 0, 45.00000000, '', NULL, NULL, NULL, NULL,
   '{"consumable_id": "ammo_crate", "effect": "resupply"}'::jsonb),
  ('eeee0005-eeee-4eee-8eee-eeeeeeeee005'::uuid, NULL, 'Breaching Charge',
   'Blows a door off its hinges and staggers whoever is behind it — the fast way into a room.',
   'epic', 'consumable', 25, 120.00000000, '', NULL, NULL, NULL, NULL,
   '{"consumable_id": "breaching_charge", "effect": "breach_stagger", "damage": 25}'::jsonb)
ON CONFLICT (id) DO NOTHING;

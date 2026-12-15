-- Consumables go on-chain: Medkit (37), Smoke Grenade (38), Flashbang (39),
-- Ammo Crate (40), Breaching Charge (41).
--
-- add_consumable_items.sql seeded all five with on_chain_id NULL because
-- registering a new item needs the Safe (ValorItems + ValorMarketplace are
-- Safe-owned — HandOverCeloToSafe.s.sol). The Safe batch from
-- contracts/script/RegisterConsumables.s.sol confirmed on-chain
-- (tx 0x0a3917faa61b6b77749b20c4d0947e050bcea1b86cd9ba0f7620e421d6e5c37c):
-- item 37 listed at 50 G$, 38 at 40 G$, 39 at 70 G$, 40 at 45 G$, 41 at 120 G$,
-- all active. This just points the existing rows at those on-chain ids; it
-- does not register anything.
--
-- Prices mirror the on-chain listings and must keep matching: items.price_g
-- and the on-chain listing are two halves of the same permit.
UPDATE items SET on_chain_id = 37 WHERE id = 'eeee0001-eeee-4eee-8eee-eeeeeeeee001'::uuid AND on_chain_id IS NULL;
UPDATE items SET on_chain_id = 38 WHERE id = 'eeee0002-eeee-4eee-8eee-eeeeeeeee002'::uuid AND on_chain_id IS NULL;
UPDATE items SET on_chain_id = 39 WHERE id = 'eeee0003-eeee-4eee-8eee-eeeeeeeee003'::uuid AND on_chain_id IS NULL;
UPDATE items SET on_chain_id = 40 WHERE id = 'eeee0004-eeee-4eee-8eee-eeeeeeeee004'::uuid AND on_chain_id IS NULL;
UPDATE items SET on_chain_id = 41 WHERE id = 'eeee0005-eeee-4eee-8eee-eeeeeeeee005'::uuid AND on_chain_id IS NULL;

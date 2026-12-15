// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Script.sol";
import "../src/ValorItems.sol";
import "../src/ValorMarketplace.sol";

/// @notice Registers the five new consumables on-chain (items 37-41) so they can
///         actually be bought through the marketplace listing instead of only the
///         off-chain charged path. See apps/api/migrations/add_consumable_items.sql
///         for the DB rows and apps/api/src/handlers/items.rs::charges_offchain
///         for the interim off-chain-charged path these replace once this runs.
///
/// @dev    OWNERSHIP IS THE SAFE, NOT AN EOA.
///         ValorItems and ValorMarketplace were handed to the 3-of-3 Safe
///         (HandOverCeloToSafe.s.sol). `owner()` on both contracts resolves to
///         that Safe's address. Running this with `--broadcast` and a plain EOA
///         key reverts with "caller is not owner" unless that key happens to BE
///         a Safe signer running through the Safe's own execTransaction — a
///         plain forge broadcast is not that.
///
///         The reliable path is Safe{Wallet}'s Transaction Builder
///         (app.safe.global → New transaction → Transaction Builder), adding TEN
///         contract-interaction calls in one batch, in this order:
///           1.  ValorItems.registerItem(37, 0, "")   — Medkit
///           2.  ValorMarketplace.listItem(37, 50 * 1e18)
///           3.  ValorItems.registerItem(38, 0, "")   — Smoke Grenade
///           4.  ValorMarketplace.listItem(38, 40 * 1e18)
///           5.  ValorItems.registerItem(39, 0, "")   — Flashbang
///           6.  ValorMarketplace.listItem(39, 70 * 1e18)
///           7.  ValorItems.registerItem(40, 0, "")   — Ammo Crate
///           8.  ValorMarketplace.listItem(40, 45 * 1e18)
///           9.  ValorItems.registerItem(41, 0, "")   — Breaching Charge
///           10. ValorMarketplace.listItem(41, 120 * 1e18)
///         Batching all ten means either none of it lands or all of it does —
///         no consumable half-registered.
///
///         This script still runs fine against a LOCAL FORK (no --broadcast, or
///         `vm.prank` the Safe in a test) to sanity-check the calls before
///         building the Safe batch by hand, and gives the exact calldata via
///         `forge script ... -vvvv` if the Transaction Builder's raw-data entry
///         is easier than wiring up each function in its UI.
///
/// ⚠️ PRICES MUST MATCH the DB exactly (50 / 40 / 70 / 45 / 120 G$).
///    `items.price_g` and the on-chain listing are two halves of the same
///    permit — if they disagree, every purchase reverts. Once the Safe batch
///    confirms, write a follow-up migration (mirroring
///    add_class_guns_onchain.sql) pointing these five rows at on_chain_id
///    37-41, with the Safe batch's tx hash as the Celoscan evidence.
contract RegisterConsumables is Script {
    uint256 constant D = 1e18; // G$ decimals

    uint256 constant MEDKIT_ID = 37;
    uint256 constant MEDKIT_PRICE_G = 50;

    uint256 constant SMOKE_GRENADE_ID = 38;
    uint256 constant SMOKE_GRENADE_PRICE_G = 40;

    uint256 constant FLASHBANG_ID = 39;
    uint256 constant FLASHBANG_PRICE_G = 70;

    uint256 constant AMMO_CRATE_ID = 40;
    uint256 constant AMMO_CRATE_PRICE_G = 45;

    uint256 constant BREACHING_CHARGE_ID = 41;
    uint256 constant BREACHING_CHARGE_PRICE_G = 120;

    function run() external {
        uint256 deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address itemsAddr = vm.envAddress("ITEMS_CONTRACT");
        address marketAddr = vm.envAddress("MARKETPLACE_CONTRACT");

        ValorItems valorItems = ValorItems(itemsAddr);
        ValorMarketplace marketplace = ValorMarketplace(marketAddr);

        vm.startBroadcast(deployerKey);

        valorItems.registerItem(MEDKIT_ID, 0, ""); // maxSupply 0 = unlimited
        marketplace.listItem(MEDKIT_ID, MEDKIT_PRICE_G * D);

        valorItems.registerItem(SMOKE_GRENADE_ID, 0, "");
        marketplace.listItem(SMOKE_GRENADE_ID, SMOKE_GRENADE_PRICE_G * D);

        valorItems.registerItem(FLASHBANG_ID, 0, "");
        marketplace.listItem(FLASHBANG_ID, FLASHBANG_PRICE_G * D);

        valorItems.registerItem(AMMO_CRATE_ID, 0, "");
        marketplace.listItem(AMMO_CRATE_ID, AMMO_CRATE_PRICE_G * D);

        valorItems.registerItem(BREACHING_CHARGE_ID, 0, "");
        marketplace.listItem(BREACHING_CHARGE_ID, BREACHING_CHARGE_PRICE_G * D);

        vm.stopBroadcast();

        console.log("Registered + listed: Medkit (id=%d, %d G$)", MEDKIT_ID, MEDKIT_PRICE_G);
        console.log("Registered + listed: Smoke Grenade (id=%d, %d G$)", SMOKE_GRENADE_ID, SMOKE_GRENADE_PRICE_G);
        console.log("Registered + listed: Flashbang (id=%d, %d G$)", FLASHBANG_ID, FLASHBANG_PRICE_G);
        console.log("Registered + listed: Ammo Crate (id=%d, %d G$)", AMMO_CRATE_ID, AMMO_CRATE_PRICE_G);
        console.log("Registered + listed: Breaching Charge (id=%d, %d G$)", BREACHING_CHARGE_ID, BREACHING_CHARGE_PRICE_G);
    }
}

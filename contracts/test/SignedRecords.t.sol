// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";
import "../src/ValorGameRecord.sol";
import "../src/ValorRewardPool.sol";

contract MockGToken3 {
    mapping(address => uint256) public balanceOf;
    function mint(address to, uint256 amount) external { balanceOf[to] += amount; }
    function transfer(address to, uint256 amount) external returns (bool) {
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }
}

/// Signed records: the backend signs, anyone submits, each lands once.
contract SignedRecordsTest is Test {
    ValorGameRecord record;
    ValorRewardPool pool;
    MockGToken3 gToken;

    uint256 backendKey = 0xB0B;
    address backend;
    address owner = makeAddr("owner");
    address player = makeAddr("player");
    address stranger = makeAddr("stranger");
    uint256 deadline;

    function setUp() public {
        backend = vm.addr(backendKey);
        record = ValorGameRecord(address(new ERC1967Proxy(
            address(new ValorGameRecord()),
            abi.encodeCall(ValorGameRecord.initialize, (backend, owner))
        )));
        gToken = new MockGToken3();
        pool = ValorRewardPool(address(new ERC1967Proxy(
            address(new ValorRewardPool()),
            abi.encodeCall(ValorRewardPool.initialize, (address(gToken), backend, owner))
        )));
        gToken.mint(address(pool), 10_000e18);
        deadline = block.timestamp + 7 days;
    }

    function _sign(uint256 key, bytes32 domain, bytes32 structHash) internal pure returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, keccak256(abi.encodePacked("\x19\x01", domain, structHash)));
        return abi.encodePacked(r, s, v);
    }

    function _battleSig(uint256 key, bytes32 id, uint256 dl) internal view returns (bytes memory) {
        return _sign(key, record.domainSeparator(), keccak256(abi.encode(
            record.BATTLE_TYPEHASH(), id, player, address(0), uint8(10), uint8(0), true, dl
        )));
    }

    // ── GameRecord ──

    function test_PlayerSendsSignedBattle_SameEvent() public {
        bytes32 id = bytes32(uint256(7));
        bytes memory sig = _battleSig(backendKey, id, deadline);
        vm.expectEmit(true, true, true, true, address(record));
        emit ValorGameRecord.BattleRecorded(id, player, address(0), 10, 0, true, block.timestamp);
        vm.prank(player);
        record.recordBattleSigned(id, player, address(0), 10, 0, true, deadline, sig);
        assertTrue(record.isRecorded(record.BATTLE_TYPEHASH(), id));
    }

    function test_AnyoneCanSubmit_ButOnlyOnce() public {
        bytes32 id = bytes32(uint256(8));
        bytes memory sig = _battleSig(backendKey, id, deadline);
        vm.prank(stranger); // e.g. the relay falling back
        record.recordBattleSigned(id, player, address(0), 10, 0, true, deadline, sig);
        vm.prank(player);
        vm.expectRevert(ValorGameRecord.AlreadyRecorded.selector);
        record.recordBattleSigned(id, player, address(0), 10, 0, true, deadline, sig);
    }

    function test_WrongSignerRejected() public {
        bytes32 id = bytes32(uint256(9));
        bytes memory sig = _battleSig(0xBAD, id, deadline);
        vm.prank(player);
        vm.expectRevert(ValorGameRecord.InvalidRecordSignature.selector);
        record.recordBattleSigned(id, player, address(0), 10, 0, true, deadline, sig);
    }

    function test_TamperedFieldsRejected() public {
        bytes32 id = bytes32(uint256(10));
        bytes memory sig = _battleSig(backendKey, id, deadline);
        vm.prank(player);
        vm.expectRevert(ValorGameRecord.InvalidRecordSignature.selector);
        record.recordBattleSigned(id, player, address(0), 99, 0, true, deadline, sig); // xp changed
    }

    function test_ExpiredRejected() public {
        bytes32 id = bytes32(uint256(11));
        bytes memory sig = _battleSig(backendKey, id, deadline);
        vm.warp(deadline + 1);
        vm.prank(player);
        vm.expectRevert(ValorGameRecord.RecordExpired.selector);
        record.recordBattleSigned(id, player, address(0), 10, 0, true, deadline, sig);
    }

    function test_SignedCharacter_AttemptRankVerification() public {
        bytes32 id = keccak256("character");
        bytes memory sig = _sign(backendKey, record.domainSeparator(), keccak256(abi.encode(
            record.CHARACTER_TYPEHASH(), id, player, keccak256("Phantom"), keccak256("Ghost"), deadline
        )));
        vm.expectEmit(true, false, false, true, address(record));
        emit ValorGameRecord.CharacterClaimed(player, "Phantom", "Ghost", block.timestamp);
        vm.prank(player);
        record.claimCharacterSigned(id, player, "Phantom", "Ghost", deadline, sig);

        sig = _sign(backendKey, record.domainSeparator(), keccak256(abi.encode(
            record.ATTEMPT_TYPEHASH(), id, player, keccak256("endless"), deadline
        )));
        vm.expectEmit(true, true, false, true, address(record));
        emit ValorGameRecord.AttemptStarted(id, player, "endless", block.timestamp);
        vm.prank(player);
        record.recordAttemptSigned(id, player, "endless", deadline, sig); // same id, different kind: allowed

        sig = _sign(backendKey, record.domainSeparator(), keccak256(abi.encode(
            record.RANKUP_TYPEHASH(), id, player, keccak256("Gold"), deadline
        )));
        vm.prank(player);
        record.recordRankUpSigned(id, player, "Gold", deadline, sig);

        sig = _sign(backendKey, record.domainSeparator(), keccak256(abi.encode(
            record.VERIFICATION_TYPEHASH(), id, player, deadline
        )));
        vm.prank(player);
        record.recordVerificationSigned(id, player, deadline, sig);
    }

    // ── Communities ──

    function _communitySig(uint256 key, bytes32 id, address who, string memory slug, uint256 seq, uint256 dl)
        internal view returns (bytes memory)
    {
        return _sign(key, record.domainSeparator(), keccak256(abi.encode(
            record.COMMUNITY_TYPEHASH(), id, who, keccak256(bytes(slug)), seq, dl
        )));
    }

    function _community(address sender, bytes32 id, string memory slug, uint256 seq) internal {
        bytes memory sig = _communitySig(backendKey, id, player, slug, seq, deadline);
        vm.prank(sender);
        record.recordCommunityChangeSigned(id, player, slug, seq, deadline, sig);
    }

    function test_Community_JoinSwitchLeave() public {
        bytes32 lautech = keccak256("lautech");
        bytes32 unilag = keccak256("unilag");

        vm.expectEmit(true, true, true, true, address(record));
        emit ValorGameRecord.CommunityChanged(player, bytes32(0), lautech, "lautech", 1, block.timestamp);
        _community(player, bytes32(uint256(100)), "lautech", 1);
        assertEq(record.communityOf(player), lautech);

        // The "from" in the event is what the chain held, not something the record claims.
        vm.expectEmit(true, true, true, true, address(record));
        emit ValorGameRecord.CommunityChanged(player, lautech, unilag, "unilag", 2, block.timestamp);
        _community(player, bytes32(uint256(101)), "unilag", 2);
        assertEq(record.communityOf(player), unilag);

        vm.expectEmit(true, true, true, true, address(record));
        emit ValorGameRecord.CommunityChanged(player, unilag, bytes32(0), "", 3, block.timestamp);
        _community(player, bytes32(uint256(102)), "", 3);
        assertEq(record.communityOf(player), bytes32(0));
        assertEq(record.communitySeq(player), 3);
    }

    function test_Community_RejoinSameGroupNeedsNewId() public {
        _community(player, bytes32(uint256(110)), "lautech", 1);
        _community(player, bytes32(uint256(111)), "", 2);
        _community(player, bytes32(uint256(112)), "lautech", 3); // leave and rejoin: fine
        assertEq(record.communityOf(player), keccak256("lautech"));
        bytes memory sig = _communitySig(backendKey, bytes32(uint256(112)), player, "lautech", 3, deadline);
        vm.prank(player);
        vm.expectRevert(ValorGameRecord.AlreadyRecorded.selector);
        record.recordCommunityChangeSigned(bytes32(uint256(112)), player, "lautech", 3, deadline, sig);
    }

    function test_Community_OlderRecordCannotUndoNewer() public {
        bytes32 id1 = bytes32(uint256(120));
        bytes32 id2 = bytes32(uint256(121));
        bytes memory early = _communitySig(backendKey, id1, player, "lautech", 1, deadline);
        _community(player, id2, "unilag", 2); // the newer one lands first
        vm.prank(player);
        vm.expectRevert(ValorGameRecord.StaleCommunityRecord.selector);
        record.recordCommunityChangeSigned(id1, player, "lautech", 1, deadline, early);
        assertEq(record.communityOf(player), keccak256("unilag"));
        // A stale revert rolls everything back, so the id is not burned.
        assertFalse(record.isRecorded(record.COMMUNITY_TYPEHASH(), id1));
    }

    function test_Community_MissingEarlierRecordDoesNotBlock() public {
        // Records 1 and 2 were never sent; 3 carries the whole state and lands alone.
        _community(player, bytes32(uint256(130)), "lautech", 3);
        assertEq(record.communityOf(player), keccak256("lautech"));
    }

    function test_Community_AnyoneCanSubmit_ButOnlyOnce() public {
        bytes32 id = bytes32(uint256(140));
        _community(stranger, id, "lautech", 1); // e.g. someone relaying it
        assertEq(record.communityOf(player), keccak256("lautech"));
        bytes memory sig = _communitySig(backendKey, id, player, "lautech", 1, deadline);
        vm.prank(player);
        vm.expectRevert(ValorGameRecord.AlreadyRecorded.selector);
        record.recordCommunityChangeSigned(id, player, "lautech", 1, deadline, sig);
    }

    function test_Community_WrongSignerTamperedAndExpiredRejected() public {
        bytes32 id = bytes32(uint256(150));
        bytes memory bad = _communitySig(0xBAD, id, player, "lautech", 1, deadline);
        vm.prank(player);
        vm.expectRevert(ValorGameRecord.InvalidRecordSignature.selector);
        record.recordCommunityChangeSigned(id, player, "lautech", 1, deadline, bad);

        bytes memory good = _communitySig(backendKey, id, player, "lautech", 1, deadline);
        vm.prank(player);
        vm.expectRevert(ValorGameRecord.InvalidRecordSignature.selector);
        record.recordCommunityChangeSigned(id, player, "unilag", 1, deadline, good); // slug changed

        vm.prank(player);
        vm.expectRevert(ValorGameRecord.InvalidRecordSignature.selector);
        record.recordCommunityChangeSigned(id, stranger, "lautech", 1, deadline, good); // someone else's wallet

        vm.warp(deadline + 1);
        vm.prank(player);
        vm.expectRevert(ValorGameRecord.RecordExpired.selector);
        record.recordCommunityChangeSigned(id, player, "lautech", 1, deadline, good);
    }

    function test_Community_PlayersAreIndependent() public {
        _community(player, bytes32(uint256(160)), "lautech", 5);
        bytes memory sig = _sign(backendKey, record.domainSeparator(), keccak256(abi.encode(
            record.COMMUNITY_TYPEHASH(), bytes32(uint256(161)), stranger, keccak256("unilag"), uint256(1), deadline
        )));
        vm.prank(stranger);
        record.recordCommunityChangeSigned(bytes32(uint256(161)), stranger, "unilag", 1, deadline, sig);
        assertEq(record.communityOf(stranger), keccak256("unilag"));
        assertEq(record.communityOf(player), keccak256("lautech"));
    }

    /// Prints the digest the Rust signer (chain.rs `community_digest_matches_contract_vector`)
    /// must reproduce: same typehash, same struct encoding, a fixed record address.
    function test_Community_DigestVector() public view {
        address rec = 0xd4ec6dB553E206cdf741448F94bD3B02D81c8571;
        bytes32 domain = keccak256(abi.encode(
            keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
            keccak256(bytes("ValorGameRecord")), keccak256(bytes("1")), uint256(42220), rec
        ));
        bytes32 sh = keccak256(abi.encode(
            record.COMMUNITY_TYPEHASH(), keccak256("vector-community"), address(0xaa),
            keccak256(bytes("lautech")), uint256(7), uint256(2_000_000_000)
        ));
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", domain, sh));
        console.logBytes32(digest);
        assertEq(record.COMMUNITY_TYPEHASH(), keccak256("CommunityChange(bytes32 id,address player,string slug,uint256 seq,uint256 deadline)"));
    }

    function test_OldBackendFunctionsUnchanged() public {
        vm.prank(backend);
        record.recordBattle(bytes32(uint256(1)), player, address(0), 10, 0, true);
        vm.prank(player);
        vm.expectRevert(ValorGameRecord.OnlyBackend.selector);
        record.recordBattle(bytes32(uint256(1)), player, address(0), 10, 0, true);
    }

    // ── RewardPool ──

    function _rewardSig(uint256 key, uint256 amount, bytes32 ref, uint256 dl) internal view returns (bytes memory) {
        return _sign(key, pool.domainSeparator(), keccak256(abi.encode(pool.REWARD_TYPEHASH(), player, amount, ref, dl)));
    }

    function test_PlayerClaimsSignedReward() public {
        bytes32 ref = keccak256("first_clear:p:1");
        bytes memory sig = _rewardSig(backendKey, 10e18, ref, deadline);
        vm.expectEmit(true, false, true, true, address(pool));
        emit ValorRewardPool.BountyDistributed(player, 10e18, ref);
        vm.prank(player);
        pool.claimReward(player, 10e18, ref, deadline, sig);
        assertEq(gToken.balanceOf(player), 10e18);
        assertTrue(pool.rewardRefUsed(ref));
    }

    function test_StrangerSubmitting_StillPaysPlayer() public {
        bytes32 ref = keccak256("r2");
        bytes memory sig = _rewardSig(backendKey, 5e18, ref, deadline);
        vm.prank(stranger);
        pool.claimReward(player, 5e18, ref, deadline, sig);
        assertEq(gToken.balanceOf(player), 5e18);
        assertEq(gToken.balanceOf(stranger), 0);
    }

    function test_RewardRefSharedWithRelayPath() public {
        bytes32 ref = keccak256("r3");
        vm.prank(backend);
        pool.distributeReward(player, 5e18, ref);
        bytes memory sig = _rewardSig(backendKey, 5e18, ref, deadline);
        vm.prank(player);
        vm.expectRevert(ValorRewardPool.RefAlreadyUsed.selector);
        pool.claimReward(player, 5e18, ref, deadline, sig);
    }

    function test_RewardTamperAndWrongSignerRejected() public {
        bytes32 ref = keccak256("r4");
        bytes memory sig = _rewardSig(backendKey, 5e18, ref, deadline);
        vm.prank(player);
        vm.expectRevert(ValorRewardPool.InvalidRewardSignature.selector);
        pool.claimReward(player, 500e18, ref, deadline, sig); // amount raised
        sig = _rewardSig(0xBAD, 5e18, ref, deadline);
        vm.prank(player);
        vm.expectRevert(ValorRewardPool.InvalidRewardSignature.selector);
        pool.claimReward(player, 5e18, ref, deadline, sig);
    }

    function test_RewardExpiredRejected() public {
        bytes32 ref = keccak256("r5");
        bytes memory sig = _rewardSig(backendKey, 5e18, ref, deadline);
        vm.warp(deadline + 1);
        vm.prank(player);
        vm.expectRevert(ValorRewardPool.RewardExpired.selector);
        pool.claimReward(player, 5e18, ref, deadline, sig);
    }
}

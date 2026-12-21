import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePurchaseCosts,
  purchaseBalance,
  calculateProductionPerSecond,
  calculateOfflineReward,
  canUnlockSkill,
  createPrestigeResetState,
  recoverSave,
  migrateSaveData,
  getCrystalStage,
  getUnlockedBadgeIds,
} from '../src/game/systems/game-rules.js';

test('purchase costs follow the configured growth curves and remain safe', () => {
  assert.deepEqual(calculatePurchaseCosts(), { autoMiner: 12, pickaxe: 20, minerUpgrade: 40 });
  assert.deepEqual(calculatePurchaseCosts({ autoMiners: 1, pickaxeLevel: 1, minerUpgradeLevel: 1 }), {
    autoMiner: 16, pickaxe: 35, minerUpgrade: 66,
  });
  assert.equal(calculatePurchaseCosts({ autoMiners: 10000 }).autoMiner, Number.MAX_SAFE_INTEGER);
});

test('purchase deducts the exact cost and rejects insufficient balances', () => {
  assert.equal(purchaseBalance(100, 35), 65);
  assert.equal(purchaseBalance(34, 35), null);
  assert.equal(purchaseBalance(100, -1), null);
});

test('automatic production includes facility level, permanent skills and temporary boosts', () => {
  assert.equal(calculateProductionPerSecond({ autoMiners: 3 }), 3);
  assert.equal(calculateProductionPerSecond({ autoMiners: 3, minerUpgradeLevel: 2 }), 9);
  assert.equal(calculateProductionPerSecond({ autoMiners: 3, minerUpgradeLevel: 2, prestigeMultiplier: 1.35, boostMultiplier: 2 }), 24);
});

test('offline reward is floored, non-negative and capped at 12 hours', () => {
  assert.equal(calculateOfflineReward(90, 7), 630);
  assert.equal(calculateOfflineReward(90.9, 7.5), 630);
  assert.equal(calculateOfflineReward(-5, 7), 0);
  assert.equal(calculateOfflineReward(100000, 2), 86400);
  assert.equal(calculateOfflineReward(13 * 60 * 60, 2), 86400);
});

test('skill tree enforces prerequisites, ownership and point costs', () => {
  const skill = { id: 'singularity', cost: 2, requires: ['precision', 'automation'] };
  assert.equal(canUnlockSkill(skill, ['precision', 'automation'], 2), true);
  assert.equal(canUnlockSkill(skill, ['precision'], 5), false);
  assert.equal(canUnlockSkill(skill, ['precision', 'automation'], 1), false);
  assert.equal(canUnlockSkill(skill, ['precision', 'automation', 'singularity'], 5), false);
});

test('prestige resets run-specific progress while preserving lifetime and permanent progress', () => {
  const before = {
    crystals: 75, stats: { crystalsEarned: 900 }, unlockedBadges: ['first-harvest'],
    prestigeUpgrades: ['resonance'], autoMiners: 8, pickaxeLevel: 4, minerUpgradeLevel: 3,
    missionPoints: 30, activeBoosts: { production: { endsAt: 123 } },
    offlineElapsedSeconds: 10, offlineReward: 20, offlineProductionPerSecond: 2,
    pendingOfflineSavedAt: 100, isOfflineRewardPending: true,
  };
  const after = createPrestigeResetState(before, 2, 5, { dateKey: '2026-12-20' });
  assert.equal(after.crystals, 75);
  assert.deepEqual(after.stats, before.stats);
  assert.deepEqual(after.unlockedBadges, before.unlockedBadges);
  assert.deepEqual(after.prestigeUpgrades, before.prestigeUpgrades);
  assert.equal(after.prestigeCount, 2);
  assert.equal(after.prestigePoints, 5);
  for (const key of ['autoMiners', 'pickaxeLevel', 'minerUpgradeLevel', 'missionPoints', 'offlineElapsedSeconds', 'offlineReward', 'offlineProductionPerSecond']) {
    assert.equal(after[key], 0);
  }
  assert.deepEqual(after.activeBoosts, {});
  assert.equal(after.pendingOfflineSavedAt, null);
  assert.equal(after.isOfflineRewardPending, false);
});

test('corrupt primary save is recovered from a valid backup', () => {
  const parse = (raw) => {
    const value = JSON.parse(raw);
    if (!value.valid) throw new Error('corrupt');
    return value;
  };
  assert.deepEqual(recoverSave('{bad json', '{"valid":true,"revision":3}', parse), {
    save: { valid: true, revision: 3 }, recovered: true, available: true,
  });
  assert.equal(recoverSave(null, null, parse).available, true);
  assert.equal(recoverSave('{bad', '{"valid":false}', parse).available, false);
});

test('legacy save versions migrate old drills and initialize newer fields safely', () => {
  const migrated = migrateSaveData({ version: 5, autoMiners: 2, crystalDrills: 3 });
  assert.equal(migrated.autoMiners, 17);
  assert.equal(migrated.missionPoints, 0);
  assert.deepEqual(migrated.prestigeUpgrades, []);
  assert.deepEqual(migrateSaveData({ version: 10 }), null);
});

test('crystal evolution and badge unlock thresholds are inclusive', () => {
  const stages = [{ key: 'blue', threshold: 0 }, { key: 'cyan', threshold: 100 }, { key: 'gold', threshold: 500 }];
  assert.equal(getCrystalStage(499, stages).key, 'cyan');
  assert.equal(getCrystalStage(500, stages).key, 'gold');
  const badges = [{ id: 'one', threshold: 100 }, { id: 'two', threshold: 500 }];
  assert.deepEqual(getUnlockedBadgeIds(500, badges), ['one', 'two']);
});

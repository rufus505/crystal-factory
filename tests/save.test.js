import test from 'node:test';
import assert from 'node:assert/strict';
import { createDailyMissionState } from '../src/daily-missions.js';
import { MAX_OFFLINE_SECONDS } from '../src/game/systems/game-rules.js';
import { getSaveChecksum, parseAndValidateSave, applySave, cloneSaveSnapshot, saveGameState } from '../src/game/systems/save.js';

const stats = {
  manualMines: 0,
  crystalsEarned: 0,
  facilitiesBought: 0,
  upgradesBought: 0,
  playSeconds: 0,
};

function createValidSave() {
  const save = {
    version: 9,
    revision: 1,
    crystals: 100,
    autoMiners: 2,
    pickaxeLevel: 1,
    minerUpgradeLevel: 0,
    lastPlayedAt: Date.now(),
    offlineProductionPerSecond: 2,
    savedAt: Date.now(),
    stats: { ...stats },
    dailyMissions: createDailyMissionState('2026-12-26'),
    missionPoints: 0,
    purchasedMissionBadges: [],
    activeBoosts: {},
    prestigeCount: 0,
    prestigePoints: 0,
    prestigeUpgrades: [],
  };
  save.checksum = getSaveChecksum(save);
  return save;
}

test('save checksum is deterministic and detects modified save data', () => {
  const save = createValidSave();
  const checksum = getSaveChecksum(save);
  assert.equal(getSaveChecksum(save), checksum);
  save.crystals += 1;
  assert.notEqual(getSaveChecksum(save), checksum);
});

test('save validator accepts a valid current save and rejects a changed checksum', () => {
  const save = createValidSave();
  const scene = { stats: { ...stats } };
  assert.ok(parseAndValidateSave(scene, JSON.stringify(save)));

  save.crystals += 1;
  assert.equal(parseAndValidateSave(scene, JSON.stringify(save)), null);
});

test('offline elapsed time is capped at the configured 12-hour limit', () => {
  const save = createValidSave();
  save.lastPlayedAt = Date.now() - 48 * 60 * 60 * 1000;
  save.savedAt = save.lastPlayedAt;
  save.checksum = getSaveChecksum(save);

  const scene = {
    stats: { ...stats },
    getBaseProductionPerSecond: () => 2,
  };
  const parsed = parseAndValidateSave(scene, JSON.stringify(save));
  applySave(scene, parsed);

  assert.equal(scene.offlineElapsedSeconds, MAX_OFFLINE_SECONDS);
});

test('version 11 checksum is stable when JSON object keys are reordered', () => {
  const save = createValidSave();
  save.version = 11;
  save.newYear2027Claimed = false;
  save.checksum = getSaveChecksum(save);

  const reordered = {
    ...save,
    stats: {
      playSeconds: save.stats.playSeconds,
      upgradesBought: save.stats.upgradesBought,
      facilitiesBought: save.stats.facilitiesBought,
      crystalsEarned: save.stats.crystalsEarned,
      manualMines: save.stats.manualMines,
    },
  };
  assert.equal(getSaveChecksum(reordered), save.checksum);
  assert.ok(parseAndValidateSave({ stats: { ...stats } }, JSON.stringify(reordered)));
});

test('cloud save snapshot remains valid when live nested game state changes', () => {
  const save = createValidSave();
  save.version = 11;
  save.newYear2027Claimed = false;
  save.checksum = getSaveChecksum(save);
  const snapshot = cloneSaveSnapshot(save);

  // Simulate the game mutating nested state while the cloud request is in flight.
  save.stats.crystalsEarned += 100;
  save.dailyMissions.missions[0].progress += 1;

  assert.ok(parseAndValidateSave({ stats: { ...stats } }, JSON.stringify(snapshot)));
  assert.equal(parseAndValidateSave({ stats: { ...stats } }, JSON.stringify(save)), null);
});

test('collecting an offline reward resets the saved timestamp so reload cannot grant it again', () => {
  const now = 1_798_800_000_000;
  const originalDateNow = Date.now;
  const originalWindow = globalThis.window;
  const values = new Map();
  let cloudSnapshot = null;

  Date.now = () => now;
  globalThis.window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
  };

  try {
    const scene = {
      saveKey: 'test-save',
      backupSaveKey: 'test-save-backup',
      saveRevision: 4,
      crystals: 250,
      autoMiners: 2,
      pickaxeLevel: 1,
      minerUpgradeLevel: 0,
      stats: { ...stats, crystalsEarned: 250 },
      dailyMissions: createDailyMissionState('2026-12-31'),
      missionPoints: 10,
      purchasedMissionBadges: [],
      activeBoosts: {},
      prestigeCount: 0,
      prestigePoints: 0,
      prestigeUpgrades: [],
      newYear2027Claimed: false,
      isOfflineRewardPending: false,
      pendingOfflineSavedAt: now - 6 * 60 * 60 * 1000,
      getBaseProductionPerSecond: () => 2,
      updateSaveStatus() {},
      cloudSaveSync: (save) => { cloudSnapshot = cloneSaveSnapshot(save); },
    };

    // This is the save operation performed after the reward is collected.
    saveGameState(scene);

    const localRaw = values.get('test-save');
    const localSave = JSON.parse(localRaw);
    assert.equal(localSave.savedAt, now);
    assert.equal(localSave.lastPlayedAt, now);
    assert.equal(scene.saveRevision, 5);
    assert.ok(parseAndValidateSave({ stats: { ...stats } }, localRaw));

    // The exact same post-claim timestamp must be sent to cloud storage.
    assert.ok(cloudSnapshot);
    assert.equal(cloudSnapshot.savedAt, now);
    assert.equal(cloudSnapshot.lastPlayedAt, now);
    assert.ok(parseAndValidateSave({ stats: { ...stats } }, JSON.stringify(cloudSnapshot)));

    // Loading the saved state again must not create another pending reward.
    const reloadedScene = {
      stats: { ...stats },
      getBaseProductionPerSecond: () => 2,
    };
    applySave(reloadedScene, parseAndValidateSave(reloadedScene, localRaw));
    assert.equal(reloadedScene.offlineElapsedSeconds, 0);
    assert.equal(reloadedScene.offlineReward, 0);
    assert.equal(reloadedScene.isOfflineRewardPending, false);
  } finally {
    Date.now = originalDateNow;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createDailyMissionState } from '../src/daily-missions.js';
import { MAX_OFFLINE_SECONDS } from '../src/game/systems/game-rules.js';
import { getSaveChecksum, parseAndValidateSave, applySave, cloneSaveSnapshot } from '../src/game/systems/save.js';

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

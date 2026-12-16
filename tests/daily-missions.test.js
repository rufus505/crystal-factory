import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_MISSION_DEFINITIONS,
  DAILY_ALL_CLEAR_REWARD,
  getTokyoDateKey,
  createDailyMissionState,
  isValidDailyMissionState,
  addDailyMissionProgress,
  claimDailyMissionReward,
  claimDailyAllClearReward,
} from '../src/daily-missions.js';

test('daily missions are deterministic for a date and contain three unique missions', () => {
  const first = createDailyMissionState('2026-12-16');
  const second = createDailyMissionState('2026-12-16');
  assert.deepEqual(first, second);
  assert.equal(first.missions.length, 3);
  assert.equal(new Set(first.missions.map((mission) => mission.id)).size, 3);
  assert.equal(isValidDailyMissionState(first), true);
});

test('Tokyo date key follows Japan time', () => {
  assert.equal(getTokyoDateKey(new Date('2026-12-15T15:30:00.000Z')), '2026-12-16');
});

test('daily missions award dedicated point amounts', () => {
  assert.deepEqual(DAILY_MISSION_DEFINITIONS.map((mission) => mission.reward), [10, 12, 12, 12, 15]);
  assert.equal(DAILY_ALL_CLEAR_REWARD, 20);
});

test('progress is capped at the mission target', () => {
  const manual = DAILY_MISSION_DEFINITIONS.find((item) => item.metric === 'manualMines');
  const state = {
    dateKey: '2026-12-16',
    missions: [
      { id: manual.id, progress: 0, claimed: false },
      { id: 'crystal-collector', progress: 0, claimed: false },
      { id: 'factory-builder', progress: 0, claimed: false },
    ],
    allClearClaimed: false,
  };
  assert.equal(isValidDailyMissionState(state), true);
  addDailyMissionProgress(state, 'manualMines', manual.target + 100);
  assert.equal(state.missions[0].progress, manual.target);
});

test('mission point rewards and all-clear bonus can only be claimed once', () => {
  const state = createDailyMissionState('2026-12-16');
  for (const mission of state.missions) {
    const definition = DAILY_MISSION_DEFINITIONS.find((item) => item.id === mission.id);
    addDailyMissionProgress(state, definition.metric, definition.target);
    assert.equal(claimDailyMissionReward(state, mission.id), definition.reward);
    assert.equal(claimDailyMissionReward(state, mission.id), 0);
  }
  assert.equal(claimDailyAllClearReward(state), DAILY_ALL_CLEAR_REWARD);
  assert.equal(claimDailyAllClearReward(state), 0);
  assert.equal(isValidDailyMissionState(state), true);
});

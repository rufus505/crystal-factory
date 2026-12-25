import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPrestigeRequirement,
  getPrestigeMultipliers,
  getBaseProductionPerSecond,
  getActiveBoostMultiplier,
  getProductionPerSecond,
  getBoostRemaining,
} from '../src/game/systems/economy.js';

test('prestige requirements preserve the existing progression and increment', () => {
  assert.equal(getPrestigeRequirement(0), 50_000_000);
  assert.equal(getPrestigeRequirement(3), 300_000_000);
  assert.equal(getPrestigeRequirement(4), 350_000_000);
  assert.equal(getPrestigeRequirement(5), 400_000_000);
});

test('prestige multipliers combine owned upgrades and ignore unknown ids', () => {
  assert.deepEqual(getPrestigeMultipliers([]), { click: 1, production: 1 });
  assert.deepEqual(getPrestigeMultipliers(['resonance', 'precision', 'missing']), {
    click: 1.35,
    production: 1.1,
  });
  assert.deepEqual(getPrestigeMultipliers(['resonance', 'automation', 'singularity']), {
    click: 1.35,
    production: 1.6,
  });
});

test('base and boosted production retain integer flooring', () => {
  assert.equal(getBaseProductionPerSecond({ autoMiners: 3, minerUpgradeLevel: 2, prestigeMultiplier: 1.1 }), 9);
  assert.equal(getProductionPerSecond({ autoMiners: 3, minerUpgradeLevel: 2, prestigeMultiplier: 1.1, boostMultiplier: 2 }), 19);
});

test('boost multiplier expires at its exact end timestamp', () => {
  const boosts = { production: { endsAt: 10_000 } };
  assert.equal(getActiveBoostMultiplier(boosts, 'production', 9_999), 2);
  assert.equal(getActiveBoostMultiplier(boosts, 'production', 10_000), 1);
  assert.equal(getActiveBoostMultiplier(boosts, 'click', 9_999), 1);
});

test('boost remaining time never becomes negative', () => {
  const boosts = { production: { endsAt: 10_000 } };
  assert.equal(getBoostRemaining(boosts, 'production', 7_500), 2_500);
  assert.equal(getBoostRemaining(boosts, 'production', 10_500), 0);
  assert.equal(getBoostRemaining({}, 'production', 10_500), 0);
});

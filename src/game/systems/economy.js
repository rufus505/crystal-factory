import { calculateProductionPerSecond } from './game-rules.js';
import { PRESTIGE_REQUIREMENTS, PRESTIGE_INCREMENT_AFTER_FOURTH, PRESTIGE_UPGRADE_DEFINITIONS } from '../config/game-data.js';

export function getPrestigeRequirement(prestigeCount) {
  if (prestigeCount < PRESTIGE_REQUIREMENTS.length) return PRESTIGE_REQUIREMENTS[prestigeCount];
  return PRESTIGE_REQUIREMENTS[PRESTIGE_REQUIREMENTS.length - 1]
    + (prestigeCount - PRESTIGE_REQUIREMENTS.length + 1) * PRESTIGE_INCREMENT_AFTER_FOURTH;
}

export function getPrestigeMultipliers(ownedUpgradeIds = []) {
  return ownedUpgradeIds.reduce((total, id) => {
    const upgrade = PRESTIGE_UPGRADE_DEFINITIONS.find((item) => item.id === id);
    if (!upgrade) return total;
    total.click += upgrade.click;
    total.production += upgrade.production;
    return total;
  }, { click: 1, production: 1 });
}

export function getBaseProductionPerSecond({ autoMiners = 0, minerUpgradeLevel = 0, prestigeMultiplier = 1 } = {}) {
  return calculateProductionPerSecond({ autoMiners, minerUpgradeLevel, prestigeMultiplier });
}

export function getActiveBoostMultiplier(activeBoosts, type, now = Date.now()) {
  const boost = activeBoosts?.[type];
  return boost && boost.endsAt > now ? 2 : 1;
}

export function getProductionPerSecond({ autoMiners = 0, minerUpgradeLevel = 0, prestigeMultiplier = 1, boostMultiplier = 1 } = {}) {
  return calculateProductionPerSecond({ autoMiners, minerUpgradeLevel, prestigeMultiplier, boostMultiplier });
}

export function getBoostRemaining(activeBoosts, type, now = Date.now()) {
  return Math.max(0, (activeBoosts?.[type]?.endsAt || 0) - now);
}

export const SAVE_VERSION = 11;
export const MAX_OFFLINE_SECONDS = 12 * 60 * 60;

export function calculatePurchaseCosts({ autoMiners = 0, pickaxeLevel = 0, minerUpgradeLevel = 0 } = {}) {
  const safeCost = (base, growth, level) =>
    Math.min(Number.MAX_SAFE_INTEGER, Math.max(1, Math.floor(base * Math.pow(growth, level))));
  return {
    autoMiner: safeCost(12, 1.38, autoMiners),
    pickaxe: safeCost(20, 1.75, pickaxeLevel),
    minerUpgrade: safeCost(40, 1.65, minerUpgradeLevel),
  };
}

export function purchaseBalance(balance, cost) {
  if (!Number.isFinite(balance) || !Number.isFinite(cost) || cost < 0 || balance < cost) return null;
  return balance - cost;
}

export function calculateProductionPerSecond({ autoMiners = 0, minerUpgradeLevel = 0, prestigeMultiplier = 1, boostMultiplier = 1 } = {}) {
  return Math.floor(autoMiners * (1 + minerUpgradeLevel) * prestigeMultiplier * boostMultiplier);
}

export function calculateOfflineReward(elapsedSeconds, productionPerSecond) {
  const elapsed = Math.min(MAX_OFFLINE_SECONDS, Math.max(0, Math.floor(Number(elapsedSeconds) || 0)));
  const rate = Math.max(0, Math.floor(Number(productionPerSecond) || 0));
  return Math.floor(elapsed * rate);
}

export function canUnlockSkill(upgrade, ownedIds = [], points = 0) {
  return Boolean(upgrade &&
    !ownedIds.includes(upgrade.id) &&
    (upgrade.requires || []).every((id) => ownedIds.includes(id)) &&
    points >= upgrade.cost);
}

export function createPrestigeResetState(state, nextPrestigeCount, nextPrestigePoints, nextDailyMissions) {
  return {
    ...state,
    prestigeCount: nextPrestigeCount,
    prestigePoints: Math.min(1e9, nextPrestigePoints),
    autoMiners: 0,
    pickaxeLevel: 0,
    minerUpgradeLevel: 0,
    missionPoints: 0,
    activeBoosts: {},
    dailyMissions: nextDailyMissions,
    offlineElapsedSeconds: 0,
    offlineReward: 0,
    offlineProductionPerSecond: 0,
    pendingOfflineSavedAt: null,
    isOfflineRewardPending: false,
  };
}

export function recoverSave(primaryRaw, backupRaw, parseAndValidate) {
  let save = null;
  if (primaryRaw) {
    try { save = parseAndValidate(primaryRaw); } catch { /* Try the backup. */ }
  }
  if (save) return { save, recovered: false, available: true };
  if (backupRaw) {
    try { save = parseAndValidate(backupRaw); } catch { /* No usable backup. */ }
    if (save) return { save, recovered: true, available: true };
  }
  return { save: null, recovered: false, available: !(primaryRaw || backupRaw) };
}

export function migrateSaveData(save) {
  if (!save || !Number.isInteger(save.version) || save.version < 1 || save.version > SAVE_VERSION) return null;
  if (save.version >= 10 && typeof save.newYear2027Claimed !== 'boolean') return null;
  const legacyDrills = Number(save.crystalDrills || 0);
  return {
    ...save,
    autoMiners: Math.floor(Number(save.autoMiners || 0) + legacyDrills * 5),
    missionPoints: save.version >= 8 ? save.missionPoints : 0,
    purchasedMissionBadges: save.version >= 8 ? [...(save.purchasedMissionBadges || [])] : [],
    activeBoosts: save.version >= 8 ? { ...(save.activeBoosts || {}) } : {},
    prestigeCount: save.version >= 9 ? save.prestigeCount : 0,
    prestigePoints: save.version >= 9 ? save.prestigePoints : 0,
    prestigeUpgrades: save.version >= 9 ? [...(save.prestigeUpgrades || [])] : [],
    newYear2027Claimed: save.version >= 10 ? save.newYear2027Claimed === true : false,
  };
}

export function getCrystalStage(crystalsEarned, stages) {
  let current = stages[0];
  for (const stage of stages) {
    if (crystalsEarned >= stage.threshold) current = stage;
  }
  return current;
}

export function getUnlockedBadgeIds(crystalsEarned, badges) {
  return badges.filter((badge) => crystalsEarned >= badge.threshold).map((badge) => badge.id);
}

import { calculateOfflineReward, recoverSave, migrateSaveData, MAX_OFFLINE_SECONDS, SAVE_VERSION } from './game-rules.js';
import { MISSION_SHOP_BADGES, PRESTIGE_UPGRADE_DEFINITIONS } from '../config/game-data.js';
import { isValidDailyMissionState, createDailyMissionState } from '../../daily-missions.js';

export function cloneSaveSnapshot(save) {
    // Cloud requests must use an immutable point-in-time copy. The live game state
    // keeps mutating nested objects such as stats and dailyMissions after each save.
    return JSON.parse(JSON.stringify(save));
  }

function stableStringify(value) {
    if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
    if (value && typeof value === 'object') {
      return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(',')}}`;
    }
    return JSON.stringify(value);
  }

export function getSaveChecksum(save) {
    // A lightweight corruption check, not a cryptographic anti-cheat signature.
    const checksumPayload = {
      version: save.version,
      revision: save.revision,
      crystals: save.crystals,
      autoMiners: save.autoMiners,
      pickaxeLevel: save.pickaxeLevel,
      minerUpgradeLevel: save.minerUpgradeLevel,
      lastPlayedAt: save.lastPlayedAt,
      offlineProductionPerSecond: save.offlineProductionPerSecond,
      savedAt: save.savedAt,
      stats: save.stats,
      ...(save.version >= 7 ? { dailyMissions: save.dailyMissions } : {}),
      ...(save.version >= 8 ? { missionPoints: save.missionPoints, purchasedMissionBadges: save.purchasedMissionBadges, activeBoosts: save.activeBoosts } : {}),
      ...(save.version >= 9 ? { prestigeCount: save.prestigeCount, prestigePoints: save.prestigePoints, prestigeUpgrades: save.prestigeUpgrades } : {}),
      ...(save.version >= 10 ? { newYear2027Claimed: save.newYear2027Claimed } : {}),
    };
    // JSONB does not preserve object key order. Version 11 uses canonical JSON
    // so checksums remain valid after a round trip through Supabase.
    const payload = save.version >= 11
      ? stableStringify(checksumPayload)
      : JSON.stringify(checksumPayload);
    let hash = 0x811c9dc5;
    for (let index = 0; index < payload.length; index += 1) {
      hash ^= payload.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }

export function parseAndValidateSave(scene, rawSave) {
    const save = JSON.parse(rawSave);
    if (![1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].includes(save?.version)) return null;

    const fields = {
      crystals: Number(save.crystals ?? 0),
      autoMiners: Number(save.autoMiners ?? 0),
      legacyCrystalDrills: Number(save.crystalDrills ?? 0),
      pickaxeLevel: Number(save.pickaxeLevel ?? 0),
      minerUpgradeLevel: Number(save.minerUpgradeLevel ?? 0),
    };
    const limits = {
      crystals: 1e12,
      autoMiners: 1e6,
      legacyCrystalDrills: 1e6,
      pickaxeLevel: 10000,
      minerUpgradeLevel: 10000,
    };
    if (Object.entries(fields).some(([key, value]) =>
      !Number.isSafeInteger(value) || value < 0 || value > limits[key]
    )) return null;

    const stats = {};
    for (const key of Object.keys(scene.stats)) {
      const value = Number(save.stats?.[key] ?? 0);
      if (!Number.isSafeInteger(value) || value < 0 || value > 1e12) return null;
      stats[key] = value;
    }

    if (save.version >= 7 && !isValidDailyMissionState(save.dailyMissions)) return null;
    if (save.version >= 8) {
      if (!Number.isSafeInteger(save.missionPoints) || save.missionPoints < 0 || save.missionPoints > 1e9 ||
          !Array.isArray(save.purchasedMissionBadges) ||
          save.purchasedMissionBadges.some((id) => !MISSION_SHOP_BADGES.some((badge) => badge.id === id)) ||
          new Set(save.purchasedMissionBadges).size !== save.purchasedMissionBadges.length ||
          !save.activeBoosts || typeof save.activeBoosts !== 'object' || Array.isArray(save.activeBoosts)) return null;
      for (const type of ['click', 'production']) {
        const boost = save.activeBoosts[type];
        if (boost !== undefined && (!boost || !Number.isSafeInteger(boost.endsAt) || boost.endsAt < 0)) return null;
      }
      if (Object.keys(save.activeBoosts).some((type) => !['click', 'production'].includes(type))) return null;
    }

    if (save.version >= 10 && typeof save.newYear2027Claimed !== 'boolean') return null;

    if (save.version >= 9) {
      if (!Number.isSafeInteger(save.prestigeCount) || save.prestigeCount < 0 || save.prestigeCount > 1e6 ||
          !Number.isSafeInteger(save.prestigePoints) || save.prestigePoints < 0 || save.prestigePoints > 1e9 ||
          !Array.isArray(save.prestigeUpgrades) ||
          save.prestigeUpgrades.some((id) => !PRESTIGE_UPGRADE_DEFINITIONS.some((item) => item.id === id)) ||
          new Set(save.prestigeUpgrades).size !== save.prestigeUpgrades.length) return null;
    }

    if (save.version >= 6) {
      if (!Number.isSafeInteger(save.revision) || save.revision < 1 ||
          typeof save.checksum !== 'string' ||
          getSaveChecksum(save) !== save.checksum) return null;
    }

    const autoMiners = Math.floor(fields.autoMiners + fields.legacyCrystalDrills * 5);
    if (!Number.isSafeInteger(autoMiners) || autoMiners > 1e6) return null;

    return { ...migrateSaveData(save), fields, stats, autoMiners };
  }

export function applySave(scene, save) {
    const { fields } = save;
    scene.saveRevision = Number.isSafeInteger(save.revision) ? save.revision : 0;
    scene.crystals = Math.floor(fields.crystals);
    // Legacy saves: convert each Crystal Drill into five Auto Miners.
    scene.autoMiners = save.autoMiners;
    scene.pickaxeLevel = Math.floor(fields.pickaxeLevel);
    scene.minerUpgradeLevel = Math.floor(fields.minerUpgradeLevel);
    scene.stats = { ...scene.stats, ...save.stats };
    scene.dailyMissions = isValidDailyMissionState(save.dailyMissions) ? save.dailyMissions : null;
    scene.missionPoints = save.version >= 8 ? save.missionPoints : 0;
    scene.purchasedMissionBadges = save.version >= 8 ? [...save.purchasedMissionBadges] : [];
    scene.activeBoosts = save.version >= 8 ? { ...save.activeBoosts } : {};
    scene.prestigeCount = save.version >= 9 ? save.prestigeCount : 0;
    scene.prestigePoints = save.version >= 9 ? save.prestigePoints : 0;
    scene.prestigeUpgrades = save.version >= 9 ? [...save.prestigeUpgrades] : [];
    scene.newYear2027Claimed = save.version >= 10 ? save.newYear2027Claimed : false;

    const savedAt = Number(save.lastPlayedAt ?? save.savedAt ?? 0);
    const currentProduction = scene.getBaseProductionPerSecond();
    const savedProduction = Number(save.offlineProductionPerSecond ?? currentProduction);
    if (Number.isFinite(savedAt) && savedAt > 0 &&
        Number.isFinite(savedProduction) && savedProduction >= 0) {
      const elapsed = Math.max(0, Math.floor((Date.now() - savedAt) / 1000));
      scene.offlineElapsedSeconds = Math.min(elapsed, MAX_OFFLINE_SECONDS);
      // Never let a stale or edited save claim a production rate above the owned facilities.
      scene.offlineProductionPerSecond = Math.min(savedProduction, currentProduction);
      scene.pendingOfflineSavedAt = savedAt;
      scene.offlineReward = calculateOfflineReward(scene.offlineElapsedSeconds, scene.offlineProductionPerSecond);
      scene.isOfflineRewardPending = scene.offlineElapsedSeconds > 0;
    }
  }

export function loadGameState(scene) {
    try {
      const primaryRaw = window.localStorage.getItem(scene.saveKey);
      const backupRaw = window.localStorage.getItem(scene.backupSaveKey);
      scene.hasStoredSave = Boolean(primaryRaw || backupRaw);
      const recovery = recoverSave(primaryRaw, backupRaw, (raw) => parseAndValidateSave(scene, raw));
      const save = recovery.save;
      scene.saveRecovered = recovery.recovered;
      scene.saveAvailable = recovery.available;

      if (!save) return;

      applySave(scene, save);
      scene.hasContinueData = true;
    } catch (error) {
      scene.saveAvailable = false;
    }
  }

export function saveGameState(scene) {
    try {
      const savedAt = scene.isOfflineRewardPending && scene.pendingOfflineSavedAt
        ? scene.pendingOfflineSavedAt
        : Date.now();
      const savedProduction = scene.isOfflineRewardPending
        ? scene.offlineProductionPerSecond
        : scene.getBaseProductionPerSecond();
      const previousRaw = window.localStorage.getItem(scene.saveKey);
      const save = {
        version: SAVE_VERSION,
        revision: (scene.saveRevision || 0) + 1,
        crystals: scene.crystals,
        autoMiners: scene.autoMiners,
        pickaxeLevel: scene.pickaxeLevel,
        minerUpgradeLevel: scene.minerUpgradeLevel,
        lastPlayedAt: savedAt,
        offlineProductionPerSecond: savedProduction,
        savedAt,
        stats: scene.stats,
        dailyMissions: scene.dailyMissions || createDailyMissionState(),
        missionPoints: scene.missionPoints,
        purchasedMissionBadges: scene.purchasedMissionBadges,
        activeBoosts: scene.activeBoosts,
        prestigeCount: scene.prestigeCount,
        prestigePoints: scene.prestigePoints,
        prestigeUpgrades: scene.prestigeUpgrades,
        newYear2027Claimed: scene.newYear2027Claimed === true,
      };
      save.checksum = getSaveChecksum(save);

      // Keep the last known primary save as a recovery point before replacing it.
      // When recovering from backup, do not overwrite that good backup with the corrupt primary.
      if (previousRaw && !scene.saveRecovered) {
        window.localStorage.setItem(scene.backupSaveKey, previousRaw);
      }
      window.localStorage.setItem(scene.saveKey, JSON.stringify(save));
      scene.saveRevision = save.revision;
      scene.saveRecovered = false;
      scene.saveAvailable = true;
      // Cloud synchronization is optional and must never interrupt local saving.
      try { scene.cloudSaveSync?.(save); } catch (error) {
        console.warn('Cloud save queue failed:', error);
      }
    } catch (error) {
      scene.saveAvailable = false;
    }
    scene.updateSaveStatus();
  }


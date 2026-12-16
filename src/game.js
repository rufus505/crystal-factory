import Phaser from 'phaser';
import './style.css';
import {
  DAILY_MISSION_DEFINITIONS,
  DAILY_ALL_CLEAR_REWARD,
  getTokyoDateKey,
  createDailyMissionState,
  isValidDailyMissionState,
  addDailyMissionProgress,
  claimDailyMissionReward,
  claimDailyAllClearReward,
} from './daily-missions.js';

let leaderboardClient = null;
let worldChampionStatus = null;
const MISSION_SHOP_ITEMS = [
  { id: 'badge-aurora', type: 'badge', cost: 80, icon: '🌌', nameJa: 'オーロラバッジ', nameEn: 'AURORA BADGE', descJa: 'ミッションショップ限定の記念バッジ。', descEn: 'A commemorative badge exclusive to the mission shop.' },
  { id: 'badge-starlight', type: 'badge', cost: 160, icon: '🌟', nameJa: '星明かりバッジ', nameEn: 'STARLIGHT BADGE', descJa: 'ミッションショップ限定の特別バッジ。', descEn: 'A special badge exclusive to the mission shop.' },
  { id: 'badge-galaxy', type: 'badge', cost: 300, icon: '🪐', nameJa: '銀河バッジ', nameEn: 'GALAXY BADGE', descJa: 'ミッションショップの最高ランクバッジ。', descEn: 'The highest-tier mission shop badge.' },
  { id: 'boost-click', type: 'boost', boost: 'click', duration: 300000, cost: 45, icon: '⚒️', nameJa: '採掘ブースト', nameEn: 'MINING BOOST', descJa: '5分間、手動採掘の獲得量が2倍。', descEn: 'Double manual mining gains for 5 minutes.' },
  { id: 'boost-production', type: 'boost', boost: 'production', duration: 300000, cost: 65, icon: '⚙️', nameJa: '生産ブースト', nameEn: 'PRODUCTION BOOST', descJa: '5分間、自動生産量が2倍。', descEn: 'Double automatic production for 5 minutes.' },
];
const MISSION_SHOP_BADGES = MISSION_SHOP_ITEMS.filter((item) => item.type === 'badge');
const CRYSTAL_STAGES = [
  { key: 'blue', threshold: 0, nameJa: 'ブルー', nameEn: 'BLUE' },
  { key: 'cyan', threshold: 100, nameJa: 'シアン', nameEn: 'CYAN' },
  { key: 'purple', threshold: 500, nameJa: 'パープル', nameEn: 'PURPLE' },
  { key: 'gold', threshold: 2000, nameJa: 'ゴールド', nameEn: 'GOLD' },
  { key: 'crimson', threshold: 10000, nameJa: 'クリムゾン', nameEn: 'CRIMSON' },
];
const BADGE_DEFINITIONS = [
  { id: 'first-harvest', threshold: 100, icon: '💠', nameJa: '初めての結晶', nameEn: 'FIRST HARVEST', descJa: '累計100個のクリスタルを集める', descEn: 'Collect 100 crystals in total' },
  { id: 'skilled-miner', threshold: 500, icon: '⛏️', nameJa: '熟練採掘者', nameEn: 'SKILLED MINER', descJa: '累計500個のクリスタルを集める', descEn: 'Collect 500 crystals in total' },
  { id: 'factory-owner', threshold: 2000, icon: '🏭', nameJa: '工場のオーナー', nameEn: 'FACTORY OWNER', descJa: '累計2,000個のクリスタルを集める', descEn: 'Collect 2,000 crystals in total' },
  { id: 'crystal-master', threshold: 10000, icon: '💎', nameJa: 'クリスタルマスター', nameEn: 'CRYSTAL MASTER', descJa: '累計10,000個のクリスタルを集める', descEn: 'Collect 10,000 crystals in total' },
  { id: 'legendary-miner', threshold: 50000, icon: '👑', nameJa: '伝説の採掘者', nameEn: 'LEGENDARY MINER', descJa: '累計50,000個のクリスタルを集める', descEn: 'Collect 50,000 crystals in total' },
];
let announcementsClient = null;
let leaderboardClientPromise = null;

function ensureLeaderboardClient() {
  if (!leaderboardClientPromise) {
    leaderboardClientPromise = import('./leaderboard.js').then(({ createLeaderboardClient }) => {
      leaderboardClient = createLeaderboardClient();
      return leaderboardClient;
    });
  }
  return leaderboardClientPromise;
}

document.querySelector('#announcements-toggle').addEventListener('click', async () => {
  if (!announcementsClient) {
    const { createAnnouncementsClient } = await import('./announcements.js');
    announcementsClient = createAnnouncementsClient();
  }
  announcementsClient.openPanel();
});

class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
    this.crystals = 0;
    this.autoMiners = 0;
    this.currentCrystalStage = -1;
    this.pickaxeLevel = 0;
    this.minerUpgradeLevel = 0;
    this.lastPlayedAt = null;
    this.offlineProductionPerSecond = 0;
    this.offlineElapsedSeconds = 0;
    this.offlineReward = 0;
    this.pendingOfflineSavedAt = null;
    this.saveKey = 'crystal-factory-save-v1';
    this.backupSaveKey = `${this.saveKey}-backup`;
    this.saveAvailable = true;
    this.saveRecovered = false;
    this.stats = { manualMines: 0, crystalsEarned: 0, facilitiesBought: 0, upgradesBought: 0, playSeconds: 0 };
    this.dailyMissions = null;
    this.missionPoints = 0;
    this.purchasedMissionBadges = [];
    this.activeBoosts = {};
    this.language = localStorage.getItem('crystal-factory-language') || 'ja';
    this.soundEnabled = localStorage.getItem('crystal-factory-sound') !== 'off';
    this.audioContext = null;
    this.audioMasterGain = null;
    this.activeSoundVoices = new Set();
    this.maxConcurrentSounds = 4;
    this.lastMineSoundAt = 0;
    this.mineSoundInterval = 75;
  }

  playSound(kind = 'mine') {
    if (!this.soundEnabled) return;

    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;

      // Reuse one AudioContext and one master gain node for the entire scene.
      this.audioContext ??= new AudioContextClass();
      if (!this.audioMasterGain) {
        this.audioMasterGain = this.audioContext.createGain();
        this.audioMasterGain.gain.value = 0.8;
        this.audioMasterGain.connect(this.audioContext.destination);
      }

      if (this.audioContext.state === 'closed') return;
      if (this.audioContext.state === 'suspended') {
        this.audioContext.resume().catch(() => {
          // Audio is optional; a resume failure must never interrupt gameplay.
        });
      }

      const now = this.audioContext.currentTime;

      // Throttle only repetitive mining sounds; important UI/reward sounds remain responsive.
      if (kind === 'mine') {
        const wallNow = performance.now();
        if (wallNow - this.lastMineSoundAt < this.mineSoundInterval) return;
        this.lastMineSoundAt = wallNow;
      }

      // Keep a hard cap on simultaneous voices. Recycle the oldest voice if necessary.
      if (this.activeSoundVoices.size >= this.maxConcurrentSounds) {
        const oldestVoice = this.activeSoundVoices.values().next().value;
        if (oldestVoice) {
          try { oldestVoice.oscillator.stop(); } catch (error) { /* Already stopped. */ }
        }
      }

      const oscillator = this.audioContext.createOscillator();
      const gain = this.audioContext.createGain();
      const tones = { mine: [620, 920], buy: [420, 760], reward: [520, 1040], upgrade: [360, 880] };
      const [start, end] = tones[kind] || tones.mine;
      const voice = { oscillator, gain };
      this.activeSoundVoices.add(voice);

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(start, now);
      oscillator.frequency.exponentialRampToValueAtTime(end, now + 0.09);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.07, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      oscillator.connect(gain);
      gain.connect(this.audioMasterGain);

      oscillator.onended = () => {
        this.activeSoundVoices.delete(voice);
        try { oscillator.disconnect(); } catch (error) { /* Ignore cleanup errors. */ }
        try { gain.disconnect(); } catch (error) { /* Ignore cleanup errors. */ }
      };

      oscillator.start(now);
      oscillator.stop(now + 0.17);
    } catch (error) {
      // Sound failures are non-fatal and must not affect crystal collection or gameplay.
    }
  }

  create() {
    const { width, height } = this.scale;
    this.loadGameState();
    this.ensureDailyMissionState();
    this.unlockedBadges = new Set(this.getBadges().filter((badge) => this.stats.crystalsEarned >= badge.threshold).map((badge) => badge.id));

    this.cameras.main.setBackgroundColor('#101827');

    const stars = this.add.graphics();
    stars.fillStyle(0x52647d, 0.65);
    for (let i = 0; i < 48; i += 1) {
      const x = Phaser.Math.Between(28, width - 28);
      const y = Phaser.Math.Between(24, height - 24);
      stars.fillRect(x, y, 2, 2);
    }

    this.storageHeader = this.add.text(width / 2, 42, 'CRYSTAL STORAGE', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#91a4bd',
      letterSpacing: 3,
    }).setOrigin(0.5);

    this.counter = this.add.text(width / 2, 84, '0', {
      fontFamily: 'monospace',
      fontSize: '44px',
      color: '#f4f7fb',
      fontStyle: 'bold',
    }).setOrigin(0.5);

    this.crystalsLabel = this.add.text(width / 2, 119, 'CRYSTALS', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#7f91aa',
      letterSpacing: 4,
    }).setOrigin(0.5);

    this.createCrystalTexture();
    this.evolutionText = this.add.text(width / 2, 151, '', {
      fontFamily: 'monospace',
      fontSize: '9px',
      color: '#91a4bd',
      letterSpacing: 1,
    }).setOrigin(0.5);
    const crystal = this.add.image(width / 2, 244, this.getCrystalTextureKey())
      .setOrigin(0.5)
      .setScale(0.82)
      .setInteractive({ useHandCursor: true });
    this.crystalSprite = crystal;
    this.updateCrystalEvolution();

    crystal.on('pointerdown', (pointer) => {
      if (!this.input.enabled) return;
      this.collectCrystal(pointer);
      this.tweens.add({
        targets: crystal,
        scaleX: 0.76,
        scaleY: 0.76,
        duration: 65,
        yoyo: true,
        ease: 'Quad.easeOut',
      });
    });

    this.productionText = this.add.text(width / 2, 322, 'TOTAL PRODUCTION  +0 CRYSTALS / SEC', {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: '#83b8d9',
      letterSpacing: 1,
    }).setOrigin(0.5);

    this.createShopButton(260, 365, 'autoMiner', 250, 62);
    this.createShopButton(540, 365, 'pickaxe', 250, 62);
    this.createShopButton(400, 438, 'minerUpgrade', 250, 62);

    this.saveStatus = this.add.text(width / 2, 488, 'AUTO-SAVED LOCALLY', {
      fontFamily: 'monospace',
      fontSize: '9px',
      color: '#6f9aaf',
      letterSpacing: 1,
    }).setOrigin(0.5);

    this.instructionsText = this.add.text(width / 2, 507, 'CLICK THE CRYSTAL  /  SPACE TO MINE', {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: '#71849e',
      letterSpacing: 1,
    }).setOrigin(0.5);

    this.input.keyboard?.on('keydown-SPACE', (event) => {
      event.preventDefault();
      this.collectCrystal({ x: width / 2, y: 244 });
    });

    this.time.addEvent({
      delay: 5000,
      loop: true,
      callback: () => this.saveGameState(),
    });

    this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        if (typeof renderMissionShop === 'function' && missionShopPanel && !missionShopPanel.hidden) renderMissionShop();
        const production = this.getProductionPerSecond();
        if (production > 0 && !this.isOfflineRewardPending) {
          this.crystals += production;
          this.stats.crystalsEarned += production;
          this.recordDailyProgress('automaticCrystals', production, false);
          this.recordDailyProgress('crystalsEarned', production, false);
          leaderboardClient?.syncScore(this.stats.crystalsEarned);
          this.checkBadgeUnlocks();
          this.updateCrystalEvolution();
          this.updateResourceDisplay();
          this.updateShopUI();
        }
      },
    });

    this.updateResourceDisplay();
    this.updateShopUI();
    this.updateSaveStatus();
    this.time.addEvent({ delay: 1000, loop: true, callback: () => { this.stats.playSeconds += 1; } });
    this.time.addEvent({ delay: 30000, loop: true, callback: () => this.ensureDailyMissionState() });
    this.refreshLanguage();
    this.createCrystalEffects();
    this.game.events.emit('crystal-factory-scene-ready', this);
    if (this.offlineElapsedSeconds > 0) this.showOfflineReward();
  }

  getSaveChecksum(save) {
    // A lightweight corruption check, not a cryptographic anti-cheat signature.
    const payload = JSON.stringify({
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
    });
    let hash = 0x811c9dc5;
    for (let index = 0; index < payload.length; index += 1) {
      hash ^= payload.charCodeAt(index);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }

  parseAndValidateSave(rawSave) {
    const save = JSON.parse(rawSave);
    if (![1, 2, 3, 4, 5, 6, 7, 8].includes(save?.version)) return null;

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
    for (const key of Object.keys(this.stats)) {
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

    if (save.version >= 6) {
      if (!Number.isSafeInteger(save.revision) || save.revision < 1 ||
          typeof save.checksum !== 'string' ||
          this.getSaveChecksum(save) !== save.checksum) return null;
    }

    const autoMiners = Math.floor(fields.autoMiners + fields.legacyCrystalDrills * 5);
    if (!Number.isSafeInteger(autoMiners) || autoMiners > 1e6) return null;

    return { ...save, fields, stats, autoMiners };
  }

  applySave(save) {
    const { fields } = save;
    this.saveRevision = Number.isSafeInteger(save.revision) ? save.revision : 0;
    this.crystals = Math.floor(fields.crystals);
    // Legacy saves: convert each Crystal Drill into five Auto Miners.
    this.autoMiners = save.autoMiners;
    this.pickaxeLevel = Math.floor(fields.pickaxeLevel);
    this.minerUpgradeLevel = Math.floor(fields.minerUpgradeLevel);
    this.stats = { ...this.stats, ...save.stats };
    this.dailyMissions = isValidDailyMissionState(save.dailyMissions) ? save.dailyMissions : null;
    this.missionPoints = save.version >= 8 ? save.missionPoints : 0;
    this.purchasedMissionBadges = save.version >= 8 ? [...save.purchasedMissionBadges] : [];
    this.activeBoosts = save.version >= 8 ? { ...save.activeBoosts } : {};

    const savedAt = Number(save.lastPlayedAt ?? save.savedAt ?? 0);
    const currentProduction = this.getBaseProductionPerSecond();
    const savedProduction = Number(save.offlineProductionPerSecond ?? currentProduction);
    if (Number.isFinite(savedAt) && savedAt > 0 &&
        Number.isFinite(savedProduction) && savedProduction >= 0) {
      const elapsed = Math.max(0, Math.floor((Date.now() - savedAt) / 1000));
      this.offlineElapsedSeconds = Math.min(elapsed, 24 * 60 * 60);
      // Never let a stale or edited save claim a production rate above the owned facilities.
      this.offlineProductionPerSecond = Math.min(savedProduction, currentProduction);
      this.pendingOfflineSavedAt = savedAt;
      this.offlineReward = Math.floor(this.offlineElapsedSeconds * this.offlineProductionPerSecond);
      this.isOfflineRewardPending = this.offlineElapsedSeconds > 0;
    }
  }

  loadGameState() {
    try {
      const primaryRaw = window.localStorage.getItem(this.saveKey);
      const backupRaw = window.localStorage.getItem(this.backupSaveKey);
      let save = null;

      if (primaryRaw) {
        try { save = this.parseAndValidateSave(primaryRaw); } catch (error) { /* Try backup. */ }
      }

      if (!save && backupRaw) {
        try { save = this.parseAndValidateSave(backupRaw); } catch (error) { /* No usable backup. */ }
        if (save) this.saveRecovered = true;
      }

      if (!save) {
        if (primaryRaw || backupRaw) this.saveAvailable = false;
        return;
      }

      this.applySave(save);
    } catch (error) {
      this.saveAvailable = false;
    }
  }

  saveGameState() {
    try {
      const savedAt = this.isOfflineRewardPending && this.pendingOfflineSavedAt
        ? this.pendingOfflineSavedAt
        : Date.now();
      const savedProduction = this.isOfflineRewardPending
        ? this.offlineProductionPerSecond
        : this.getBaseProductionPerSecond();
      const previousRaw = window.localStorage.getItem(this.saveKey);
      const save = {
        version: 8,
        revision: (this.saveRevision || 0) + 1,
        crystals: this.crystals,
        autoMiners: this.autoMiners,
        pickaxeLevel: this.pickaxeLevel,
        minerUpgradeLevel: this.minerUpgradeLevel,
        lastPlayedAt: savedAt,
        offlineProductionPerSecond: savedProduction,
        savedAt,
        stats: this.stats,
        dailyMissions: this.dailyMissions || createDailyMissionState(),
        missionPoints: this.missionPoints,
        purchasedMissionBadges: this.purchasedMissionBadges,
        activeBoosts: this.activeBoosts,
      };
      save.checksum = this.getSaveChecksum(save);

      // Keep the last known primary save as a recovery point before replacing it.
      // When recovering from backup, do not overwrite that good backup with the corrupt primary.
      if (previousRaw && !this.saveRecovered) {
        window.localStorage.setItem(this.backupSaveKey, previousRaw);
      }
      window.localStorage.setItem(this.saveKey, JSON.stringify(save));
      this.saveRevision = save.revision;
      this.saveRecovered = false;
      this.saveAvailable = true;
    } catch (error) {
      this.saveAvailable = false;
    }
    this.updateSaveStatus();
  }

  ensureDailyMissionState() {
    const today = getTokyoDateKey();
    if (!isValidDailyMissionState(this.dailyMissions) || this.dailyMissions.dateKey !== today) {
      this.dailyMissions = createDailyMissionState(today);
      this.saveGameState();
      if (typeof renderDailyMissions === 'function' && dailyMissionsPanel && !dailyMissionsPanel.hidden) {
        renderDailyMissions();
      }
    }
    return this.dailyMissions;
  }

  recordDailyProgress(metric, amount, save = true) {
    this.ensureDailyMissionState();
    addDailyMissionProgress(this.dailyMissions, metric, amount);
    if (typeof renderDailyMissions === 'function' && dailyMissionsPanel && !dailyMissionsPanel.hidden) {
      renderDailyMissions();
    }
    if (save) this.saveGameState();
  }

  claimMission(missionId) {
    this.ensureDailyMissionState();
    const reward = claimDailyMissionReward(this.dailyMissions, missionId);
    if (!reward) return false;
    this.applyMissionReward(reward);
    return true;
  }

  claimAllDailyMissions() {
    this.ensureDailyMissionState();
    const reward = claimDailyAllClearReward(this.dailyMissions);
    if (!reward) return false;
    this.applyMissionReward(reward);
    return true;
  }

  applyMissionReward(points) {
    this.missionPoints = Math.min(1e9, this.missionPoints + points);
    this.playSound('reward');
    this.saveGameState();
    if (typeof renderDailyMissions === 'function') renderDailyMissions();
    if (typeof renderMissionShop === 'function' && missionShopPanel && !missionShopPanel.hidden) renderMissionShop();
  }

  formatOfflineDuration(totalSeconds) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m ${seconds}s`;
    return `${seconds}s`;
  }

  showOfflineReward() {
    const { width, height } = this.scale;
    const ja = this.language === 'ja';
    const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x050b14, 0.88)
      .setDepth(100)
      .setInteractive();
    const panel = this.add.rectangle(width / 2, height / 2, 440, 310, 0x17283d)
      .setStrokeStyle(2, 0x4c9bc8)
      .setDepth(101);
    const heading = this.add.text(width / 2, height / 2 - 122, ja ? 'オフライン報酬' : 'OFFLINE REWARDS', {
      fontFamily: 'monospace', fontSize: '23px', color: '#e8f6ff',
      fontStyle: 'bold', letterSpacing: 2,
    }).setOrigin(0.5).setDepth(102);
    const subtitle = this.add.text(width / 2, height / 2 - 88, ja ? '工場は稼働を続けていました' : 'YOUR FACTORY NEVER SLEEPS', {
      fontFamily: 'monospace', fontSize: '10px', color: '#91a4bd', letterSpacing: 1,
    }).setOrigin(0.5).setDepth(102);
    const elapsed = this.add.text(width / 2, height / 2 - 42,
      `${ja ? '経過時間' : 'OFFLINE TIME'}  ${this.formatOfflineDuration(this.offlineElapsedSeconds)}`, {
        fontFamily: 'monospace', fontSize: '14px', color: '#c4d8ed',
      }).setOrigin(0.5).setDepth(102);
    const rate = this.add.text(width / 2, height / 2 - 10,
      `${ja ? '生産量' : 'PRODUCTION'}  +${this.offlineProductionPerSecond} / ${ja ? '秒' : 'SEC'}`, {
        fontFamily: 'monospace', fontSize: '12px', color: '#83b8d9',
      }).setOrigin(0.5).setDepth(102);
    const reward = this.add.text(width / 2, height / 2 + 42,
      `+${this.offlineReward.toLocaleString()} ${ja ? 'クリスタル' : 'CRYSTALS'}`, {
        fontFamily: 'monospace', fontSize: '25px', color: '#8bdcff', fontStyle: 'bold',
      }).setOrigin(0.5).setDepth(102);
    const button = this.add.rectangle(width / 2, height / 2 + 112, 230, 44, 0x23577b)
      .setStrokeStyle(1, 0x78c9ed)
      .setInteractive({ useHandCursor: true })
      .setDepth(102);
    const buttonText = this.add.text(width / 2, height / 2 + 112, ja ? '報酬を受け取る' : 'COLLECT REWARDS', {
      fontFamily: 'monospace', fontSize: '13px', color: '#ffffff', fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(103);
    button.on('pointerdown', () => {
      this.crystals += this.offlineReward;
      this.stats.crystalsEarned += this.offlineReward;
      this.recordDailyProgress('crystalsEarned', this.offlineReward, false);
      this.recordDailyProgress('automaticCrystals', this.offlineReward, false);
      leaderboardClient?.syncScore(this.stats.crystalsEarned);
      this.checkBadgeUnlocks();
      this.updateCrystalEvolution();
      this.playSound('reward');
      this.isOfflineRewardPending = false;
      this.offlineElapsedSeconds = 0;
      this.offlineReward = 0;
      this.updateResourceDisplay();
      this.updateShopUI();
      this.saveGameState();
      [overlay, panel, heading, subtitle, elapsed, rate, reward, button, buttonText]
        .forEach((item) => item.destroy());
    });
  }

  updateSaveStatus() {
    if (!this.saveStatus) return;
    const ja = this.language === 'ja';
    this.saveStatus.setText(!this.saveAvailable
      ? (ja ? 'セーブデータを読み込めません' : 'SAVE UNAVAILABLE')
      : this.saveRecovered
        ? (ja ? 'バックアップから復元しました' : 'RESTORED FROM BACKUP')
        : (ja ? 'ローカルに自動保存' : 'AUTO-SAVED LOCALLY'));
    this.saveStatus.setColor(this.saveAvailable ? (this.saveRecovered ? '#e7c16c' : '#6f9aaf') : '#e7a16c');
  }

  getCosts() {
    // Keep early purchases accessible while gradually increasing long-term costs.
    // The cap prevents exponential growth from overflowing at very high levels.
    const safeCost = (base, growth, level) =>
      Math.min(Number.MAX_SAFE_INTEGER, Math.max(1, Math.floor(base * Math.pow(growth, level))));

    return {
      autoMiner: safeCost(12, 1.38, this.autoMiners),
      pickaxe: safeCost(20, 1.75, this.pickaxeLevel),
      minerUpgrade: safeCost(40, 1.65, this.minerUpgradeLevel),
    };
  }

  getBaseProductionPerSecond() {
    return this.autoMiners * (1 + this.minerUpgradeLevel);
  }

  getActiveBoostMultiplier(type) {
    const boost = this.activeBoosts?.[type];
    return boost && boost.endsAt > Date.now() ? 2 : 1;
  }

  getProductionPerSecond() {
    return this.getBaseProductionPerSecond() * this.getActiveBoostMultiplier('production');
  }

  getBoostRemaining(type) {
    return Math.max(0, (this.activeBoosts?.[type]?.endsAt || 0) - Date.now());
  }

  buyMissionShopItem(itemId) {
    const item = MISSION_SHOP_ITEMS.find((entry) => entry.id === itemId);
    if (!item || this.missionPoints < item.cost) return false;
    if (item.type === 'badge' && this.purchasedMissionBadges.includes(item.id)) return false;
    this.missionPoints -= item.cost;
    if (item.type === 'badge') {
      this.purchasedMissionBadges.push(item.id);
      this.playSound('reward');
      if (typeof renderBadges === 'function' && badgesPanel && !badgesPanel.hidden) renderBadges();
    } else {
      const existing = this.activeBoosts[item.boost];
      const startsAt = existing && existing.endsAt > Date.now() ? existing.endsAt : Date.now();
      this.activeBoosts[item.boost] = { endsAt: startsAt + item.duration };
      this.playSound('upgrade');
    }
    this.saveGameState();
    if (typeof renderMissionShop === 'function') renderMissionShop();
    this.updateShopUI();
    return true;
  }

  createShopButton(x, y, type, width, height) {
    const button = this.add.rectangle(x, y, width, height, 0x18334f)
      .setStrokeStyle(2, 0x3b82b8)
      .setInteractive({ useHandCursor: true });

    const title = this.add.text(x, y - 10, '', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#e8f6ff',
      fontStyle: 'bold',
    }).setOrigin(0.5);

    const details = this.add.text(x, y + 12, '', {
      fontFamily: 'monospace',
      fontSize: '9px',
      color: '#9bb8d9',
    }).setOrigin(0.5);

    button.on('pointerdown', () => this.purchase(type));
    title.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.purchase(type));
    details.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.purchase(type));

    this.shopButtons ??= {};
    this.shopButtons[type] = { button, title, details };
  }

  purchase(type) {
    const costs = this.getCosts();
    const cost = costs[type];
    if (cost === undefined || this.crystals < cost) return;

    this.crystals -= cost;
    if (type === 'autoMiner') { this.autoMiners += 1; this.stats.facilitiesBought += 1; this.recordDailyProgress('facilitiesBought', 1, false); }
    if (type === 'pickaxe') { this.pickaxeLevel += 1; this.stats.upgradesBought += 1; this.recordDailyProgress('upgradesBought', 1, false); }
    if (type === 'minerUpgrade') { this.minerUpgradeLevel += 1; this.stats.upgradesBought += 1; this.recordDailyProgress('upgradesBought', 1, false); }
    this.playSound(type.includes('Upgrade') || type === 'pickaxe' ? 'upgrade' : 'buy');

    this.updateResourceDisplay();
    this.updateShopUI();
    this.saveGameState();

    const target = this.shopButtons[type].button;
    this.tweens.add({
      targets: target,
      scaleX: 1.03,
      scaleY: 1.06,
      duration: 80,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  updateResourceDisplay() {
    this.counter.setText(this.crystals.toLocaleString());
  }

  createCrystalEffects() {
    const crystal = this.crystalSprite;
    if (!crystal) return;
    this.tweens.add({ targets: crystal, angle: 2, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: crystal, alpha: 0.82, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  refreshLanguage() {
    const ja = this.language === 'ja';
    this.storageHeader?.setText(ja ? 'クリスタル保管庫' : 'CRYSTAL STORAGE');
    this.crystalsLabel?.setText(ja ? 'クリスタル' : 'CRYSTALS');
    this.instructionsText?.setText(ja ? 'クリスタルをクリック / SPACEキーで採掘' : 'CLICK THE CRYSTAL  /  SPACE TO MINE');
    this.updateSaveStatus();
    this.updateCrystalEvolution();
    this.productionText?.setText(ja ? `生産量  +${this.getProductionPerSecond()} 個 / 秒` : `TOTAL PRODUCTION  +${this.getProductionPerSecond()} CRYSTALS / SEC`);
    this.updateShopUI();
  }

  getBadges() {
    return BADGE_DEFINITIONS;
  }

  checkBadgeUnlocks() {
    if (!this.unlockedBadges) this.unlockedBadges = new Set();
    const ja = this.language === 'ja';
    for (const badge of this.getBadges()) {
      if (this.stats.crystalsEarned < badge.threshold || this.unlockedBadges.has(badge.id)) continue;
      this.unlockedBadges.add(badge.id);
      this.playSound('reward');
      const notice = this.add.text(this.scale.width / 2, 188,
        ja ? `バッジ獲得！  ${badge.nameJa}` : `BADGE UNLOCKED!  ${badge.nameEn}`, {
          fontFamily: 'monospace', fontSize: '13px', color: '#ffe49a',
          fontStyle: 'bold', stroke: '#101827', strokeThickness: 4,
          backgroundColor: '#17283d', padding: { x: 12, y: 8 },
        }).setOrigin(0.5).setDepth(20);
      this.tweens.add({ targets: notice, y: 160, alpha: 0, delay: 1800, duration: 650,
        onComplete: () => notice.destroy() });
    }
    if (typeof renderBadges === 'function' && badgesPanel && !badgesPanel.hidden) renderBadges();
  }

  getStatistics() {
    const stage = this.getCrystalStageInfo();
    return { ...this.stats, autoMiners: this.autoMiners,
      pickaxeLevel: this.pickaxeLevel, minerUpgradeLevel: this.minerUpgradeLevel,
      crystalStageNameJa: stage.nameJa, crystalStageNameEn: stage.nameEn,
      production: this.getProductionPerSecond(), crystals: this.crystals };
  }

  getCrystalStages() {
    return CRYSTAL_STAGES;
  }

  getCrystalStageInfo() {
    const stages = this.getCrystalStages();
    let current = stages[0];
    for (const stage of stages) {
      if (this.stats.crystalsEarned >= stage.threshold) current = stage;
    }
    return current;
  }

  getCrystalTextureKey() {
    return `crystal-${this.getCrystalStageInfo().key}`;
  }

  updateCrystalEvolution() {
    const stages = this.getCrystalStages();
    const stage = this.getCrystalStageInfo();
    const stageIndex = stages.findIndex((item) => item.key === stage.key);
    const changed = this.currentCrystalStage !== -1 && this.currentCrystalStage !== stageIndex;
    const ja = this.language === 'ja';
    if (this.currentCrystalStage === stageIndex && this.currentCrystalLanguage === this.language) return;
    this.currentCrystalStage = stageIndex;
    this.currentCrystalLanguage = this.language;

    if (this.crystalSprite && this.crystalSprite.texture.key !== this.getCrystalTextureKey()) {
      this.crystalSprite.setTexture(this.getCrystalTextureKey());
    }

    const nextStage = stages[stageIndex + 1];
    const label = nextStage
      ? (ja
        ? `結晶進化 · ${stage.nameJa}  /  次: ${nextStage.threshold.toLocaleString()}`
        : `CRYSTAL EVOLUTION · ${stage.nameEn}  /  NEXT: ${nextStage.threshold.toLocaleString()}`)
      : (ja ? `結晶進化 · ${stage.nameJa}  /  MAX` : `CRYSTAL EVOLUTION · ${stage.nameEn}  /  MAX`);
    this.evolutionText?.setText(label);

    if (changed && this.crystalSprite) {
      this.playSound('upgrade');
      this.tweens.add({
        targets: this.crystalSprite,
        scaleX: 1.04,
        scaleY: 1.04,
        duration: 180,
        yoyo: true,
        ease: 'Back.easeOut',
      });
      for (let i = 0; i < 12; i += 1) {
        const spark = this.add.circle(this.crystalSprite.x, this.crystalSprite.y, Phaser.Math.Between(2, 4), 0xe8f6ff).setDepth(6);
        const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
        const distance = Phaser.Math.Between(36, 76);
        this.tweens.add({
          targets: spark,
          x: this.crystalSprite.x + Math.cos(angle) * distance,
          y: this.crystalSprite.y + Math.sin(angle) * distance,
          alpha: 0,
          scale: 0.2,
          duration: 520,
          onComplete: () => spark.destroy(),
        });
      }
    }
  }

  updateShopUI() {
    const costs = this.getCosts();
    const production = this.getProductionPerSecond();
    const ja = this.language === 'ja';
    const affordability = Object.keys(costs)
      .map((type) => this.crystals >= costs[type] ? '1' : '0')
      .join('');
    const stateSignature = [
      this.language,
      this.autoMiners,
      this.pickaxeLevel,
      this.minerUpgradeLevel,
      costs.autoMiner,
      costs.pickaxe,
      costs.minerUpgrade,
      production,
      affordability,
    ].join('|');
    if (stateSignature === this.lastShopUiSignature) return;
    this.lastShopUiSignature = stateSignature;

    const configs = {
      autoMiner: {
        title: `${ja ? '自動採掘機' : 'AUTO MINER'} · ${costs.autoMiner.toLocaleString()}`,
        details: `${ja ? '所持' : 'OWNED'}: ${this.autoMiners} / ${ja ? '購入後' : 'NEXT'}: +${1 + this.minerUpgradeLevel} ${ja ? '個/秒' : 'CRYSTALS / SEC'}`,
      },
      pickaxe: {
        title: `${ja ? 'ツルハシ強化' : 'PICKAXE UPGRADE'} · ${costs.pickaxe.toLocaleString()}`,
        details: `${ja ? 'クリック威力' : 'POWER'}: +${1 + this.pickaxeLevel} / ${ja ? '次' : 'NEXT'}: +${2 + this.pickaxeLevel} ${ja ? '個' : 'PER CLICK'}`,
      },
      minerUpgrade: {
        title: `${ja ? '採掘機強化' : 'AUTO MINER UPGRADE'} · ${costs.minerUpgrade.toLocaleString()}`,
        details: `${ja ? '1台あたり' : 'EACH MINER'}: +${1 + this.minerUpgradeLevel} / ${ja ? '強化後' : 'AFTER'}: +${2 + this.minerUpgradeLevel} ${ja ? '個/秒' : 'CRYSTALS / SEC'}`,
      },
    };

    for (const [type, config] of Object.entries(configs)) {
      const { button, title, details } = this.shopButtons[type];
      const canAfford = this.crystals >= costs[type];
      title.setText(config.title);
      details.setText(config.details);
      button.setFillStyle(canAfford ? 0x204d70 : 0x18334f);
      button.setStrokeStyle(2, canAfford ? 0x62c7ec : 0x3b82b8);
      title.setColor(canAfford ? '#ffffff' : '#c4d3e5');
    }

    this.productionText?.setText(this.language === 'ja' ? `生産量  +${production} 個 / 秒` : `TOTAL PRODUCTION  +${production} CRYSTALS / SEC`);
  }

  createCrystalTexture() {
    const palettes = {
      blue:    { shadow: 0x183d62, main: 0x42b9df, light: 0x9beaff, facet1: 0x2d83bd, facet2: 0x236ba5, facet3: 0x15517f, facet4: 0x56c8e8, sparkle: 0xc4f5ff },
      cyan:    { shadow: 0x07545d, main: 0x20d6cf, light: 0xb5fff8, facet1: 0x12aeb5, facet2: 0x087f91, facet3: 0x07586d, facet4: 0x55f0df, sparkle: 0xe0fffb },
      purple:  { shadow: 0x39215f, main: 0x9866e8, light: 0xe0c5ff, facet1: 0x7543c4, facet2: 0x57319b, facet3: 0x39206e, facet4: 0xb58aff, sparkle: 0xf0e2ff },
      gold:    { shadow: 0x684014, main: 0xf0b936, light: 0xffedaa, facet1: 0xd99520, facet2: 0xb66b16, facet3: 0x78420f, facet4: 0xffd45c, sparkle: 0xfff6d2 },
      crimson: { shadow: 0x641f39, main: 0xe64d76, light: 0xffc0d0, facet1: 0xc52e5c, facet2: 0x9b214b, facet3: 0x64152f, facet4: 0xff7898, sparkle: 0xffe2ea },
    };

    for (const [key, colors] of Object.entries(palettes)) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(colors.shadow);
      g.fillPoints([
        { x: 64, y: 4 }, { x: 104, y: 35 }, { x: 119, y: 91 },
        { x: 82, y: 151 }, { x: 42, y: 151 }, { x: 9, y: 91 },
        { x: 24, y: 35 },
      ], true);
      g.fillStyle(colors.main);
      g.fillPoints([
        { x: 64, y: 12 }, { x: 96, y: 39 }, { x: 108, y: 87 },
        { x: 78, y: 140 }, { x: 48, y: 140 }, { x: 20, y: 87 },
        { x: 32, y: 39 },
      ], true);
      g.fillStyle(colors.light);
      g.fillPoints([{ x: 64, y: 12 }, { x: 64, y: 82 }, { x: 32, y: 39 }], true);
      g.fillStyle(colors.facet1);
      g.fillPoints([{ x: 64, y: 12 }, { x: 96, y: 39 }, { x: 64, y: 82 }], true);
      g.fillStyle(colors.facet2);
      g.fillPoints([{ x: 32, y: 39 }, { x: 64, y: 82 }, { x: 20, y: 87 }], true);
      g.fillStyle(colors.facet3);
      g.fillPoints([{ x: 64, y: 82 }, { x: 108, y: 87 }, { x: 78, y: 140 }], true);
      g.fillStyle(colors.facet4);
      g.fillPoints([{ x: 64, y: 82 }, { x: 78, y: 140 }, { x: 48, y: 140 }], true);
      g.fillStyle(colors.sparkle);
      g.fillRect(42, 43, 7, 7);
      g.fillRect(35, 57, 5, 5);
      g.generateTexture(`crystal-${key}`, 128, 160);
      g.destroy();
    }
  }

  collectCrystal(pointer) {
    if (!this.input.enabled) return;
    const amount = (1 + this.pickaxeLevel) * this.getActiveBoostMultiplier('click');
    this.crystals += amount;
    this.stats.manualMines += 1;
    this.stats.crystalsEarned += amount;
    this.recordDailyProgress('manualMines', 1, false);
    this.recordDailyProgress('crystalsEarned', amount, false);
    leaderboardClient?.syncScore(this.stats.crystalsEarned);
    this.checkBadgeUnlocks();
    this.updateCrystalEvolution();
    this.playSound('mine');
    for (let i = 0; i < 7; i += 1) {
      const spark = this.add.circle(pointer.x, pointer.y, Phaser.Math.Between(2, 4), 0x8be8ff).setDepth(5);
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const distance = Phaser.Math.Between(24, 58);
      this.tweens.add({ targets: spark, x: pointer.x + Math.cos(angle) * distance, y: pointer.y + Math.sin(angle) * distance,
        alpha: 0, scale: 0.2, duration: 380, onComplete: () => spark.destroy() });
    }
    this.updateResourceDisplay();
    this.updateShopUI();
    this.saveGameState();

    const popup = this.add.text(pointer.x, pointer.y - 18, `+${amount}`, {
      fontFamily: 'monospace',
      fontSize: '18px',
      color: '#b8f2ff',
      fontStyle: 'bold',
      stroke: '#101827',
      strokeThickness: 3,
    }).setOrigin(0.5);

    this.tweens.add({
      targets: popup,
      y: popup.y - 42,
      alpha: 0,
      duration: 550,
      ease: 'Cubic.easeOut',
      onComplete: () => popup.destroy(),
    });
  }
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-root',
  width: 800,
  height: 520,
  backgroundColor: '#101827',
  pixelArt: true,
  antialias: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 800,
    height: 520,
  },
  scene: [GameScene],
});

let activeScene = null;

// Keep the Phaser game input paused while any dedicated panel is open.
function syncGameplayInputWithPanels() {
  const hasOpenPanel = [...document.querySelectorAll('.stats-backdrop')]
    .some((panel) => !panel.hidden);
  if (!activeScene?.input) return;

  // Fast panel scrolling can cause the browser to take over a pointer gesture
  // before Phaser receives its release event. Clear stale pointer state before
  // restoring gameplay input after the last panel closes.
  if (!hasOpenPanel && !activeScene.input.enabled) {
    activeScene.input.resetPointers();
  }

  activeScene.input.enabled = !hasOpenPanel;
  if (activeScene.input.keyboard) activeScene.input.keyboard.enabled = !hasOpenPanel;
}

// Update the panel and restore Phaser input synchronously. The MutationObserver
// remains a fallback for panels changed by other UI code.
function setPanelVisibility(panel, visible) {
  panel.hidden = !visible;
  panel.setAttribute('aria-hidden', String(!visible));
  syncGameplayInputWithPanels();
}

const panelInputObserver = new MutationObserver(syncGameplayInputWithPanels);
document.querySelectorAll('.stats-backdrop').forEach((panel) => {
  panelInputObserver.observe(panel, { attributes: true, attributeFilter: ['hidden'] });
});

const settingsButton = document.querySelector('#settings-toggle');
const settingsPanel = document.querySelector('#settings-panel');
const settingsClose = document.querySelector('#settings-close');
const settingsTitle = document.querySelector('#settings-title');
const settingsLanguageLabel = document.querySelector('#settings-language-label');
const settingsSoundLabel = document.querySelector('#settings-sound-label');
const languageButton = document.querySelector('#language-toggle');
const soundButton = document.querySelector('#sound-toggle');
const statsButton = document.querySelector('#stats-toggle');
const statsPanel = document.querySelector('#stats-panel');
const statsContent = document.querySelector('#stats-content');
const closeStats = document.querySelector('#stats-close');


const dailyMissionsButton = document.querySelector('#daily-missions-toggle');
const dailyMissionsPanel = document.querySelector('#daily-missions-panel');
const dailyMissionsContent = document.querySelector('#daily-missions-content');
const dailyMissionsClose = document.querySelector('#daily-missions-close');
const dailyMissionsTitle = document.querySelector('#daily-missions-title');
const dailyMissionsCount = document.querySelector('#daily-missions-count');
const dailyMissionsAllClear = document.querySelector('#daily-missions-all-clear');
const missionShopButton = document.querySelector('#mission-shop-toggle');
const missionShopPanel = document.querySelector('#mission-shop-panel');
const missionShopContent = document.querySelector('#mission-shop-content');
const missionShopClose = document.querySelector('#mission-shop-close');
const missionShopBalance = document.querySelector('#mission-shop-balance');
const missionShopActiveBoosts = document.querySelector('#mission-shop-active-boosts');

const badgesButton = document.querySelector('#badges-toggle');
const badgesPanel = document.querySelector('#badges-panel');
const badgesContent = document.querySelector('#badges-content');
const badgesCount = document.querySelector('#badges-count');
const closeBadges = document.querySelector('#badges-close');

document.addEventListener('crystal-factory-world-champion-updated', (event) => {
  worldChampionStatus = typeof event.detail?.isWorldChampion === 'boolean'
    ? event.detail.isWorldChampion
    : null;
  if (!badgesPanel.hidden) renderBadges();
});

function renderDailyMissions() {
  if (!activeScene || !activeScene.sys.isActive()) return;
  const ja = getPreferredLanguage() === 'ja';
  const state = activeScene.ensureDailyMissionState();
  const completed = state.missions.filter((mission) => {
    const definition = DAILY_MISSION_DEFINITIONS.find((item) => item.id === mission.id);
    return mission.progress >= definition.target;
  }).length;
  dailyMissionsTitle.textContent = ja ? 'デイリーミッション' : 'DAILY MISSIONS';
  dailyMissionsCount.textContent = ja
    ? `${completed} / 3 ミッション達成 · ${state.dateKey} (JST) · 所持 ${activeScene.missionPoints} pt`
    : `${completed} / 3 COMPLETED · ${state.dateKey} (JST) · ${activeScene.missionPoints} PTS`;
  dailyMissionsContent.replaceChildren();

  for (const mission of state.missions) {
    const definition = DAILY_MISSION_DEFINITIONS.find((item) => item.id === mission.id);
    const isComplete = mission.progress >= definition.target;
    const card = document.createElement('article');
    card.className = `daily-mission-card${mission.claimed ? ' is-claimed' : isComplete ? ' is-complete' : ''}`;

    const heading = document.createElement('div');
    heading.className = 'daily-mission-heading';
    const name = document.createElement('strong');
    name.textContent = ja ? definition.titleJa : definition.titleEn;
    const reward = document.createElement('span');
    reward.textContent = `+${definition.reward} ${ja ? 'ポイント' : 'PTS'}`;
    heading.append(name, reward);

    const description = document.createElement('p');
    description.textContent = ja ? definition.descriptionJa : definition.descriptionEn;

    const progressLine = document.createElement('div');
    progressLine.className = 'daily-mission-progress-line';
    const progressText = document.createElement('span');
    progressText.textContent = `${Math.min(mission.progress, definition.target).toLocaleString()} / ${definition.target.toLocaleString()}`;
    const status = document.createElement('span');
    status.textContent = mission.claimed
      ? (ja ? '受取済み' : 'CLAIMED')
      : isComplete ? (ja ? '達成！' : 'COMPLETE') : (ja ? '進行中' : 'IN PROGRESS');
    progressLine.append(progressText, status);

    const track = document.createElement('div');
    track.className = 'daily-mission-track';
    const fill = document.createElement('div');
    fill.className = 'daily-mission-fill';
    fill.style.width = `${Math.min(100, mission.progress / definition.target * 100)}%`;
    track.append(fill);

    const claim = document.createElement('button');
    claim.type = 'button';
    claim.className = 'daily-mission-claim';
    claim.dataset.missionId = mission.id;
    claim.disabled = !isComplete || mission.claimed;
    claim.textContent = mission.claimed
      ? (ja ? '受取済み' : 'CLAIMED')
      : isComplete ? (ja ? '報酬を受け取る' : 'CLAIM REWARD') : (ja ? '未達成' : 'NOT COMPLETE');

    card.append(heading, description, progressLine, track, claim);
    dailyMissionsContent.append(card);
  }

  const allClaimed = state.missions.every((mission) => mission.claimed);
  dailyMissionsAllClear.disabled = !allClaimed || state.allClearClaimed;
  dailyMissionsAllClear.textContent = state.allClearClaimed
    ? (ja ? '全達成ボーナス受取済み' : 'ALL-CLEAR BONUS CLAIMED')
    : ja ? `全ミッション達成ボーナス +${DAILY_ALL_CLEAR_REWARD} ポイント`
      : `ALL-CLEAR BONUS +${DAILY_ALL_CLEAR_REWARD} PTS`;
}

function renderMissionShop() {
  if (!activeScene || !activeScene.sys.isActive()) return;
  const ja = getPreferredLanguage() === 'ja';
  missionShopBalance.textContent = ja ? `所持ポイント：${activeScene.missionPoints} pt` : `MISSION POINTS: ${activeScene.missionPoints}`;
  const active = ['click', 'production'].map((type) => {
    const remaining = activeScene.getBoostRemaining(type);
    if (!remaining) return null;
    const item = MISSION_SHOP_ITEMS.find((entry) => entry.type === 'boost' && entry.boost === type);
    return (ja ? item.nameJa : item.nameEn) + ' ' + Math.ceil(remaining / 1000) + 's';
  }).filter(Boolean);
  missionShopActiveBoosts.textContent = active.length
    ? (ja ? '有効中：' : 'ACTIVE: ') + active.join(' · ')
    : (ja ? '有効なブーストはありません' : 'NO ACTIVE BOOSTS');
  missionShopContent.replaceChildren();
  for (const item of MISSION_SHOP_ITEMS) {
    const owned = item.type === 'badge' && activeScene.purchasedMissionBadges.includes(item.id);
    const card = document.createElement('article');
    card.className = 'mission-shop-item';
    const info = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = item.icon + ' ' + (ja ? item.nameJa : item.nameEn);
    const description = document.createElement('p');
    description.textContent = ja ? item.descJa : item.descEn;
    info.append(title, description);
    const buy = document.createElement('button');
    buy.type = 'button';
    buy.dataset.shopItemId = item.id;
    buy.disabled = owned || activeScene.missionPoints < item.cost;
    buy.textContent = owned ? (ja ? '交換済み' : 'OWNED') : item.cost + (ja ? ' ptで交換' : ' PTS · EXCHANGE');
    card.append(info, buy);
    missionShopContent.append(card);
  }
}
function openMissionShop() {
  renderMissionShop();
  setPanelVisibility(missionShopPanel, true);
}
function hideMissionShop() {
  setPanelVisibility(missionShopPanel, false);
}
missionShopButton.addEventListener('click', openMissionShop);
missionShopClose.addEventListener('click', hideMissionShop);
missionShopPanel.addEventListener('click', (event) => {
  if (event.target === missionShopPanel) hideMissionShop();
});
missionShopContent.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-shop-item-id]');
  if (button && activeScene?.buyMissionShopItem(button.dataset.shopItemId)) renderMissionShop();
});
function openDailyMissions() {
  renderDailyMissions();
  setPanelVisibility(dailyMissionsPanel, true);
}
function hideDailyMissions() {
  setPanelVisibility(dailyMissionsPanel, false);
}
dailyMissionsButton.addEventListener('click', openDailyMissions);
dailyMissionsClose.addEventListener('click', hideDailyMissions);
dailyMissionsPanel.addEventListener('click', (event) => {
  if (event.target === dailyMissionsPanel) hideDailyMissions();
});
dailyMissionsContent.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-mission-id]');
  if (button && activeScene?.claimMission(button.dataset.missionId)) renderDailyMissions();
});
dailyMissionsAllClear.addEventListener('click', () => {
  if (activeScene?.claimAllDailyMissions()) renderDailyMissions();
});

function renderBadges() {
  if (!activeScene || !activeScene.sys.isActive()) return;
  const ja = getPreferredLanguage() === 'ja';
  const earned = activeScene.stats.crystalsEarned;
  const badges = activeScene.getBadges();
  const championBadge = {
    id: 'world-champion', icon: '👑',
    nameJa: '世界王者', nameEn: 'WORLD CHAMPION',
    descJa: '世界ランキング1位の間だけ有効。順位が変わると自動解除。',
    descEn: 'Exclusive to the current global #1. Automatically removed when rank changes.',
  };
  const shopBadges = MISSION_SHOP_BADGES.map((item) => ({ ...item, threshold: 0, missionShop: true }));
  const allBadges = [championBadge, ...badges, ...shopBadges];
  const unlocked = badges.filter((badge) => earned >= badge.threshold).length +
    shopBadges.filter((badge) => activeScene.purchasedMissionBadges.includes(badge.id)).length +
    (worldChampionStatus === true ? 1 : 0);
  document.querySelector('#badges-title').textContent = ja ? 'バッジコレクション' : 'BADGE COLLECTION';
  badgesCount.textContent = ja ? `${unlocked} / ${allBadges.length} 個獲得` : `${unlocked} / ${allBadges.length} UNLOCKED`;
  badgesContent.replaceChildren();
  for (const badge of allBadges) {
    const isWorldChampion = badge.id === 'world-champion';
    const isUnlocked = isWorldChampion ? worldChampionStatus === true : badge.missionShop ? activeScene.purchasedMissionBadges.includes(badge.id) : earned >= badge.threshold;
    const card = document.createElement('article');
    card.className = `badge-card ${isUnlocked ? 'unlocked' : 'locked'}${isWorldChampion ? ' world-champion' : ''}`;
    const emblem = document.createElement('div');
    emblem.className = 'badge-emblem';
    emblem.textContent = badge.icon;
    emblem.setAttribute('aria-label', isUnlocked ? (ja ? badge.nameJa : badge.nameEn) : (ja ? '未獲得バッジ' : 'Locked badge'));
    const info = document.createElement('div');
    info.className = 'badge-info';
    const name = document.createElement('strong');
    name.textContent = isUnlocked ? (ja ? badge.nameJa : badge.nameEn) : (ja ? '？？？' : '???');
    const description = document.createElement('p');
    description.textContent = ja ? badge.descJa : badge.descEn;
    const requirement = document.createElement('small');
    requirement.textContent = badge.missionShop
      ? (isUnlocked ? (ja ? 'ミッションショップで交換済み' : 'PURCHASED FROM MISSION SHOP') : (ja ? 'ミッションショップで交換' : 'AVAILABLE IN MISSION SHOP'))
      : isWorldChampion
      ? (worldChampionStatus === true
        ? (ja ? '現在の世界ランキング1位' : 'CURRENT GLOBAL #1')
        : worldChampionStatus === null
          ? (ja ? 'ランキング確認中' : 'CHECKING RANK')
          : (ja ? '世界ランキング1位で獲得' : 'UNLOCK AT GLOBAL #1'))
      : `${earned.toLocaleString()} / ${badge.threshold.toLocaleString()} ${ja ? '個' : 'CRYSTALS'}`;
    info.append(name, description, requirement);
    card.append(emblem, info);
    badgesContent.append(card);
  }
}
function openBadges() {
  renderBadges();
  badgesPanel.hidden = false;
  leaderboardClient?.refreshChampionStatus();
  badgesPanel.setAttribute('aria-hidden', 'false');
}
function hideBadges() {
  badgesPanel.hidden = true;
  badgesPanel.setAttribute('aria-hidden', 'true');
}
badgesButton.addEventListener('click', openBadges);
closeBadges.addEventListener('click', hideBadges);
badgesPanel.addEventListener('click', (event) => {
  if (event.target === badgesPanel) hideBadges();
});

function getPreferredLanguage() {
  return localStorage.getItem('crystal-factory-language') === 'en' ? 'en' : 'ja';
}

function updateToolbarLabels() {
  const ja = getPreferredLanguage() === 'ja';
  const soundEnabled = localStorage.getItem('crystal-factory-sound') !== 'off';
  settingsButton.textContent = ja ? '設定' : 'Settings';
  settingsTitle.textContent = ja ? '設定' : 'SETTINGS';
  settingsClose.setAttribute('aria-label', ja ? '閉じる' : 'Close');
  settingsLanguageLabel.textContent = ja ? '言語' : 'Language';
  settingsSoundLabel.textContent = ja ? '効果音' : 'Sound effects';
  settingsLanguageLabel.nextElementSibling.textContent = ja ? '表示する言語を選択します。' : 'Choose the display language.';
  settingsSoundLabel.nextElementSibling.textContent = ja ? 'ゲーム内の効果音を切り替えます。' : 'Turn game sound effects on or off.';
  languageButton.textContent = ja ? 'Language: 日本語' : 'Language: English';
  soundButton.textContent = soundEnabled ? (ja ? '効果音: ON' : 'Sound: ON') : (ja ? '効果音: OFF' : 'Sound: OFF');
  statsButton.textContent = ja ? '統計' : 'Statistics';
  badgesButton.textContent = ja ? 'バッジ' : 'Badges';
  dailyMissionsButton.textContent = ja ? 'ミッション' : 'Missions';
  missionShopButton.textContent = ja ? 'ミッションショップ' : 'MISSION SHOP';
  missionShopClose.setAttribute('aria-label', ja ? '閉じる' : 'Close');
  document.querySelector('#mission-shop-title').textContent = ja ? 'ミッションショップ' : 'MISSION SHOP';
  document.querySelector('#mission-shop-note').textContent = ja ? 'ミッションポイントで限定バッジや一時ブーストを交換できます。' : 'Exchange mission points for exclusive badges and temporary boosts.';
  if (!missionShopPanel.hidden) renderMissionShop();
  dailyMissionsClose.setAttribute('aria-label', ja ? '閉じる' : 'Close');
  document.querySelector('.daily-missions-note').textContent = ja
    ? '毎日 0:00（日本時間）にミッションが更新されます。'
    : 'Missions reset daily at 00:00 Japan time.';
  if (!dailyMissionsPanel.hidden) renderDailyMissions();
  announcementsClient?.refreshLanguage();
  document.documentElement.lang = ja ? 'ja' : 'en';
  document.querySelector('.game-hint').textContent = ja
    ? '結晶をクリックして資源を集め、施設を拡張しよう'
    : 'Click crystals, collect resources, and expand your factory.';
  document.querySelector('footer').textContent = 'PHASE 12 · DAILY MISSIONS';
  document.querySelector('#stats-title').textContent = ja ? 'ゲーム統計' : 'GAME STATISTICS';
}

function renderStatistics() {
  if (!activeScene || !activeScene.sys.isActive()) return;
  const data = activeScene.getStatistics();
  const ja = getPreferredLanguage() === 'ja';
  const rows = ja ? [
    ['手動採掘回数', data.manualMines],
    ['総獲得クリスタル', data.crystalsEarned.toLocaleString()],
    ['結晶進化段階', data.crystalStageNameJa],
    ['施設購入数', data.facilitiesBought],
    ['アップグレード回数', data.upgradesBought],
    ['プレイ時間', `${Math.floor(data.playSeconds / 3600)}時間 ${Math.floor(data.playSeconds % 3600 / 60)}分`],
    ['自動採掘機', data.autoMiners],
    ['ツルハシ強化レベル', data.pickaxeLevel],
    ['採掘機強化レベル', data.minerUpgradeLevel],
    ['毎秒生産量', `${data.production} 個 / 秒`],
    ['現在の所持数', data.crystals.toLocaleString()],
  ] : [
    ['Manual mines', data.manualMines],
    ['Total crystals earned', data.crystalsEarned.toLocaleString()],
    ['Crystal evolution stage', data.crystalStageNameEn],
    ['Facilities purchased', data.facilitiesBought],
    ['Upgrades purchased', data.upgradesBought],
    ['Play time', `${Math.floor(data.playSeconds / 3600)}h ${Math.floor(data.playSeconds % 3600 / 60)}m`],
    ['Auto Miners', data.autoMiners],
    ['Pickaxe level', data.pickaxeLevel],
    ['Miner upgrade level', data.minerUpgradeLevel],
    ['Production per second', data.production],
    ['Current crystals', data.crystals.toLocaleString()],
  ];

  statsContent.replaceChildren();
  for (const [label, value] of rows) {
    const row = document.createElement('div');
    row.className = 'stat-row';
    const name = document.createElement('span');
    name.textContent = label;
    const amount = document.createElement('strong');
    amount.textContent = String(value);
    row.append(name, amount);
    statsContent.append(row);
  }
}

async function activateScene(scene) {
  if (!scene) return;
  activeScene = scene;
  syncGameplayInputWithPanels();
  const client = await ensureLeaderboardClient();
  if (activeScene !== scene) return;
  client.attachScene(scene);
  activeScene.language = getPreferredLanguage();
  activeScene.soundEnabled = localStorage.getItem('crystal-factory-sound') !== 'off';
  activeScene.refreshLanguage();
  updateToolbarLabels();
}

game.events.on('crystal-factory-scene-ready', activateScene);
const initiallyCreatedScene = game.scene.keys?.GameScene;
if (initiallyCreatedScene?.sys?.isActive()) activateScene(initiallyCreatedScene);

function openSettings() {
  updateToolbarLabels();
  settingsPanel.hidden = false;
  settingsPanel.setAttribute('aria-hidden', 'false');
}
function hideSettings() {
  settingsPanel.hidden = true;
  settingsPanel.setAttribute('aria-hidden', 'true');
}
settingsButton.addEventListener('click', openSettings);
settingsClose.addEventListener('click', hideSettings);
settingsPanel.addEventListener('click', (event) => {
  if (event.target === settingsPanel) hideSettings();
});

languageButton.addEventListener('click', () => {
  const nextLanguage = getPreferredLanguage() === 'ja' ? 'en' : 'ja';
  localStorage.setItem('crystal-factory-language', nextLanguage);
  if (activeScene?.sys.isActive()) {
    activeScene.language = nextLanguage;
    activeScene.refreshLanguage();
  }
  updateToolbarLabels();
  leaderboardClient?.refreshLanguage();
  if (!statsPanel.hidden) renderStatistics();
  if (!dailyMissionsPanel.hidden) renderDailyMissions();
});

soundButton.addEventListener('click', () => {
  const enabled = localStorage.getItem('crystal-factory-sound') === 'off';
  localStorage.setItem('crystal-factory-sound', enabled ? 'on' : 'off');
  if (activeScene?.sys.isActive()) {
    activeScene.soundEnabled = enabled;
    if (enabled) activeScene.playSound('mine');
  }
  updateToolbarLabels();
});

statsButton.addEventListener('click', () => {
  renderStatistics();
  statsPanel.hidden = false;
  statsPanel.setAttribute('aria-hidden', 'false');
});

function hideStatistics() {
  statsPanel.hidden = true;
  statsPanel.setAttribute('aria-hidden', 'true');
}

closeStats.addEventListener('click', hideStatistics);
statsPanel.addEventListener('click', (event) => {
  if (event.target === statsPanel) hideStatistics();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') activeScene?.ensureDailyMissionState();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !settingsPanel.hidden) hideSettings();
  if (event.key === 'Escape' && !statsPanel.hidden) hideStatistics();
  if (event.key === 'Escape' && !badgesPanel.hidden) hideBadges();
  if (event.key === 'Escape' && !dailyMissionsPanel.hidden) hideDailyMissions();
  if (event.key === 'Escape' && !missionShopPanel.hidden) hideMissionShop();
});

updateToolbarLabels();

window.addEventListener('beforeunload', () => {
  game.scene.getScene('GameScene')?.saveGameState();
  game.destroy(true);
});
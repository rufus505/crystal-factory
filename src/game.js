import { createCrystalTexture } from './game/systems/crystal-textures.js';
import {
  calculatePurchaseCosts, purchaseBalance, calculateProductionPerSecond,
  calculateOfflineReward, canUnlockSkill, createPrestigeResetState,
  recoverSave, migrateSaveData, getCrystalStage, getUnlockedBadgeIds,
} from './game/systems/game-rules.js';
import { createGameConfig } from './game/config/game-config.js';
import { MISSION_SHOP_ITEMS, MISSION_SHOP_BADGES, CRYSTAL_STAGES, BADGE_DEFINITIONS } from './game/config/game-data.js';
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

const PLAYER_AVATARS = [
  { id:'crystal-blue', tier:'common', cost:0, color:'#39bdf2', light:'#d5f7ff', nameJa:'蒼天の結晶', nameEn:'AZURE CRYSTAL' },
  { id:'crystal-cyan', tier:'common', cost:100, color:'#32d6dc', light:'#d9ffff', nameJa:'潮流の結晶', nameEn:'TIDAL CRYSTAL' },
  { id:'crystal-rose', tier:'common', cost:100, color:'#e978a9', light:'#ffe0f0', nameJa:'紅玉の結晶', nameEn:'ROSE CRYSTAL' },
  { id:'crystal-ember', tier:'rare', cost:300, color:'#f07843', light:'#ffe0ae', nameJa:'熾火の結晶', nameEn:'EMBER CRYSTAL' },
  { id:'crystal-forest', tier:'rare', cost:300, color:'#55c98b', light:'#d8ffe6', nameJa:'森林の結晶', nameEn:'FOREST CRYSTAL' },
  { id:'crystal-violet', tier:'rare', cost:300, color:'#a78bfa', light:'#eee6ff', nameJa:'紫電の結晶', nameEn:'VIOLET CRYSTAL' },
  { id:'crystal-amethyst', tier:'epic', cost:700, color:'#a45de8', light:'#f2d9ff', nameJa:'アメジスト', nameEn:'AMETHYST' },
  { id:'crystal-glacier', tier:'epic', cost:700, color:'#6ad8f4', light:'#e1fbff', nameJa:'氷河の結晶', nameEn:'GLACIER CRYSTAL' },
  { id:'crystal-solar', tier:'epic', cost:700, color:'#e6b84e', light:'#fff2bd', nameJa:'太陽の結晶', nameEn:'SOLAR CRYSTAL' },
  { id:'crystal-celestial', tier:'legendary', cost:1500, color:'#f3d477', light:'#fffbe0', nameJa:'天啓の結晶', nameEn:'CELESTIAL CRYSTAL' },
  { id:'crystal-abyss', tier:'legendary', cost:1500, color:'#557de8', light:'#d7e5ff', nameJa:'深淵の結晶', nameEn:'ABYSS CRYSTAL' },
  { id:'crystal-prism', tier:'legendary', cost:1500, color:'#e78bd9', light:'#fff0ff', nameJa:'七彩の結晶', nameEn:'PRISM CRYSTAL' },
];
const PLAYER_AVATAR_PROFILE_KEY = 'crystal-factory-player-avatar-profile-v1';
const PRESTIGE_REQUIREMENTS = [50_000_000, 100_000_000, 250_000_000, 300_000_000];
const PRESTIGE_INCREMENT_AFTER_FOURTH = 50_000_000;
const PRESTIGE_UNLOCK_LIFETIME_CRYSTALS = 50_000;
const TUTORIAL_STEPS = [
  { target: 'crystal', titleJa: 'クリスタルを採掘しよう', titleEn: 'MINE CRYSTALS', descJa: '中央のクリスタルをクリックして、クリスタルを集めよう。', descEn: 'Click the crystal in the center to collect crystals.' },
  { target: 'autoMiner', titleJa: '自動採掘を購入しよう', titleEn: 'BUY AN AUTO MINER', descJa: '必要な数を集めたら、左下の自動採掘施設を購入しよう。', descEn: 'Collect enough crystals, then buy the Auto Miner.' },
  { target: 'pickaxe', titleJa: '採掘道具を強化しよう', titleEn: 'UPGRADE YOUR PICKAXE', descJa: '右下の採掘強化を購入して、クリックの採掘力を上げよう。', descEn: 'Buy the Pickaxe upgrade to increase manual mining power.' },
  { target: 'minerUpgrade', titleJa: '自動生産を強化しよう', titleEn: 'BOOST PRODUCTION', descJa: '最後に自動生産強化を購入して、工場を成長させよう。', descEn: 'Buy the production upgrade to make your factory more efficient.' },
];
const PRESTIGE_UPGRADE_DEFINITIONS = [
  { id: 'resonance', cost: 1, requires: [], nameJa: '共鳴核', nameEn: 'RESONANCE CORE', descJa: 'クリック威力と自動生産をそれぞれ10%強化', descEn: 'Increase click power and automatic production by 10%.', click: 0.10, production: 0.10 },
  { id: 'precision', cost: 1, requires: ['resonance'], nameJa: '精密採掘', nameEn: 'PRECISION MINING', descJa: 'クリック採掘の威力を25%強化', descEn: 'Increase manual mining power by 25%.', click: 0.25, production: 0 },
  { id: 'automation', cost: 1, requires: ['resonance'], nameJa: '自律機構', nameEn: 'AUTONOMOUS ENGINE', descJa: '自動生産量を25%強化', descEn: 'Increase automatic production by 25%.', click: 0, production: 0.25 },
  { id: 'singularity', cost: 2, requires: ['precision', 'automation'], nameJa: '特異点', nameEn: 'SINGULARITY', descJa: 'クリック威力と自動生産をさらに25%強化', descEn: 'Further increase click power and automatic production by 25%.', click: 0.25, production: 0.25 },
];

export function startGame(Phaser) {
performance.mark('cf:startGame-enter');
let leaderboardClient = null;
let worldChampionStatus = null;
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
    this.prestigeCount = 0;
    this.prestigePoints = 0;
    this.prestigeUpgrades = [];
    this.lastPlayedAt = null;
    this.offlineProductionPerSecond = 0;
    this.offlineElapsedSeconds = 0;
    this.offlineReward = 0;
    this.pendingOfflineSavedAt = null;
    this.saveKey = 'crystal-factory-save-v1';
    this.backupSaveKey = `${this.saveKey}-backup`;
    this.saveAvailable = true;
    this.saveRecovered = false;
    this.hasStoredSave = false;
    this.hasContinueData = false;
    this.stats = { manualMines: 0, crystalsEarned: 0, facilitiesBought: 0, upgradesBought: 0, playSeconds: 0 };
    this.dailyMissions = null;
    this.missionPoints = 0;
    this.purchasedMissionBadges = [];
    this.activeBoosts = {};
    this.loadPlayerAvatarProfile();
    this.language = localStorage.getItem('crystal-factory-language') || 'ja';
    this.soundEnabled = localStorage.getItem('crystal-factory-sound') !== 'off';
    this.bgmEnabled = localStorage.getItem('crystal-factory-bgm') !== 'off';
    this.bgmVolume = Math.min(1, Math.max(0, Number(localStorage.getItem('crystal-factory-bgm-volume') ?? 0.35)));
    this.bgmGain = null;
    this.bgmNodes = [];
    this.bgmTimer = null;
    this.bgmStartedAt = 0;
    this.bgmStep = 0;
    this.audioContext = null;
    this.audioMasterGain = null;
    this.activeSoundVoices = new Set();
    this.maxConcurrentSounds = 4;
    this.lastMineSoundAt = 0;
    this.mineSoundInterval = 75;
    this.tutorialStep = -1;
  }

  init(data = {}) {
    if (!data.newGame) return;

    // A new game resets every piece of gameplay progress, but keeps user settings.
    this.crystals = 0;
    this.autoMiners = 0;
    this.currentCrystalStage = -1;
    this.pickaxeLevel = 0;
    this.minerUpgradeLevel = 0;
    this.prestigeCount = 0;
    this.prestigePoints = 0;
    this.prestigeUpgrades = [];
    this.lastPlayedAt = null;
    this.offlineProductionPerSecond = 0;
    this.offlineElapsedSeconds = 0;
    this.offlineReward = 0;
    this.pendingOfflineSavedAt = null;
    this.isOfflineRewardPending = false;
    this.saveRevision = 0;
    this.saveAvailable = true;
    this.saveRecovered = false;
    this.hasStoredSave = false;
    this.hasContinueData = false;
    this.stats = { manualMines: 0, crystalsEarned: 0, facilitiesBought: 0, upgradesBought: 0, playSeconds: 0 };
    this.dailyMissions = null;
    this.missionPoints = 0;
    this.purchasedMissionBadges = [];
    this.activeBoosts = {};
    this.unlockedBadges = new Set();
  }

  loadPlayerAvatarProfile() {
    try {
      const profile = JSON.parse(localStorage.getItem(PLAYER_AVATAR_PROFILE_KEY) || '{}');
      const owned = Array.isArray(profile.ownedAvatarIds) ? profile.ownedAvatarIds : ['crystal-blue'];
      this.ownedAvatarIds = [...new Set(['crystal-blue', ...owned.filter((id) => PLAYER_AVATARS.some((avatar) => avatar.id === id))])];
      this.avatarId = this.ownedAvatarIds.includes(profile.avatarId) ? profile.avatarId : 'crystal-blue';
    } catch {
      this.ownedAvatarIds = ['crystal-blue'];
      this.avatarId = 'crystal-blue';
    }
  }

  savePlayerAvatarProfile() {
    try {
      localStorage.setItem(PLAYER_AVATAR_PROFILE_KEY, JSON.stringify({ avatarId: this.avatarId, ownedAvatarIds: this.ownedAvatarIds }));
    } catch { /* Cosmetic profile storage must never interrupt gameplay. */ }
  }

  buyPlayerAvatar(avatarId) {
    const avatar = PLAYER_AVATARS.find((item) => item.id === avatarId);
    if (!avatar || this.ownedAvatarIds.includes(avatarId) || this.missionPoints < avatar.cost) return false;
    this.missionPoints -= avatar.cost;
    this.ownedAvatarIds.push(avatarId);
    this.avatarId = avatarId;
    this.savePlayerAvatarProfile();
    this.saveGameState();
    this.playSound('reward');
    updatePlayerAvatarDisplay();
    return true;
  }

  equipPlayerAvatar(avatarId) {
    if (!this.ownedAvatarIds.includes(avatarId)) return false;
    this.avatarId = avatarId;
    this.savePlayerAvatarProfile();
    updatePlayerAvatarDisplay();
    return true;
  }

  ensureAudioContext() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;

    this.audioContext ??= new AudioContextClass();
    if (this.audioContext.state === 'closed') return null;

    if (!this.audioMasterGain) {
      this.audioMasterGain = this.audioContext.createGain();
      this.audioMasterGain.gain.value = 0.8;
      this.audioMasterGain.connect(this.audioContext.destination);
    }

    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch(() => {
        // Audio is optional; a resume failure must never interrupt gameplay.
      });
    }
    return this.audioContext;
  }

  startBgm() {
    if (!this.bgmEnabled || this.bgmNodes.length) return;
    try {
      const context = this.ensureAudioContext();
      if (!context) return;

      const now = context.currentTime;
      const master = context.createGain();
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, now);
      filter.Q.setValueAtTime(0.65, now);
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(0.18 * this.bgmVolume, now + 3.5);
      filter.connect(master);
      master.connect(context.destination);

      // Evolving Crystal: a calm, original ambient bed that gradually gains detail.
      const padNotes = [
        { frequency: 146.83, gain: 0.20, detune: -3 },
        { frequency: 220.00, gain: 0.14, detune: 2 },
        { frequency: 293.66, gain: 0.10, detune: -2 },
        { frequency: 349.23, gain: 0.065, detune: 3 },
      ];
      const nodes = [master, filter];
      for (const note of padNotes) {
        const oscillator = context.createOscillator();
        const voiceGain = context.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(note.frequency, now);
        oscillator.detune.setValueAtTime(note.detune, now);
        voiceGain.gain.setValueAtTime(note.gain, now);
        oscillator.connect(voiceGain);
        voiceGain.connect(filter);
        oscillator.start(now);
        nodes.push(oscillator, voiceGain);
      }

      const lfo = context.createOscillator();
      const lfoGain = context.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.028, now);
      lfoGain.gain.setValueAtTime(220, now);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start(now);
      nodes.push(lfo, lfoGain);

      this.bgmGain = master;
      this.bgmNodes = nodes;
      this.bgmStartedAt = now;
      this.bgmStep = 0;

      const melody = [293.66, 349.23, 440.00, 523.25, 587.33, 523.25, 440.00, 349.23];
      const playEvolvingNote = () => {
        if (!this.audioContext || this.audioContext.state === 'closed' || !this.bgmNodes.length) return;
        const elapsed = this.audioContext.currentTime - this.bgmStartedAt;
        const beatNow = this.audioContext.currentTime;
        const note = melody[this.bgmStep % melody.length];
        const layers = elapsed >= 36 ? 3 : elapsed >= 18 ? 2 : 1;

        const addTone = (frequency, volume, duration, detune = 0) => {
          const oscillator = context.createOscillator();
          const voiceGain = context.createGain();
          oscillator.type = 'sine';
          oscillator.frequency.setValueAtTime(frequency, beatNow);
          oscillator.detune.setValueAtTime(detune, beatNow);
          voiceGain.gain.setValueAtTime(0.0001, beatNow);
          voiceGain.gain.linearRampToValueAtTime(volume, beatNow + 0.12);
          voiceGain.gain.exponentialRampToValueAtTime(0.0001, beatNow + duration);
          oscillator.connect(voiceGain);
          voiceGain.connect(filter);
          oscillator.onended = () => {
            try { oscillator.disconnect(); } catch (error) { /* Ignore cleanup errors. */ }
            try { voiceGain.disconnect(); } catch (error) { /* Ignore cleanup errors. */ }
            const oscillatorIndex = this.bgmNodes.indexOf(oscillator);
            if (oscillatorIndex >= 0) this.bgmNodes.splice(oscillatorIndex, 1);
            const gainIndex = this.bgmNodes.indexOf(voiceGain);
            if (gainIndex >= 0) this.bgmNodes.splice(gainIndex, 1);
          };
          oscillator.start(beatNow);
          oscillator.stop(beatNow + duration + 0.05);
          this.bgmNodes.push(oscillator, voiceGain);
        };

        addTone(note, 0.045 * this.bgmVolume, 2.1);
        if (layers >= 2 && this.bgmStep % 2 === 0) {
          addTone(note * 2, 0.022 * this.bgmVolume, 1.6, 2);
        }
        if (layers >= 3 && this.bgmStep % 4 === 2) {
          addTone(melody[(this.bgmStep + 3) % melody.length] * 1.5, 0.014 * this.bgmVolume, 2.8, -3);
        }
        this.bgmStep += 1;
      };

      playEvolvingNote();
      this.bgmTimer = window.setInterval(playEvolvingNote, 2600);
    } catch (error) {
      // Background music is optional and must never interrupt gameplay.
    }
  }

  stopBgm() {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (!this.bgmNodes.length || !this.audioContext || this.audioContext.state === 'closed') return;
    const now = this.audioContext.currentTime;
    const nodes = this.bgmNodes;
    this.bgmNodes = [];
    this.bgmGain?.gain.cancelScheduledValues(now);
    this.bgmGain?.gain.setValueAtTime(this.bgmGain.gain.value, now);
    this.bgmGain?.gain.linearRampToValueAtTime(0.0001, now + 0.35);
    for (const node of nodes) {
      if (typeof node.stop === 'function') {
        try { node.stop(now + 0.4); } catch (error) { /* Already stopped. */ }
      }
      if (node !== this.bgmGain) {
        window.setTimeout(() => {
          try { node.disconnect(); } catch (error) { /* Ignore cleanup errors. */ }
        }, 500);
      }
    }
    this.bgmGain = null;
  }

  setBgmEnabled(enabled) {
    this.bgmEnabled = Boolean(enabled);
    if (this.bgmEnabled) this.startBgm();
    else this.stopBgm();
  }

  setBgmVolume(volume) {
    this.bgmVolume = Math.min(1, Math.max(0, Number(volume) || 0));
    if (this.bgmGain && this.audioContext?.state !== 'closed') {
      const now = this.audioContext.currentTime;
      this.bgmGain.gain.setTargetAtTime(0.22 * this.bgmVolume, now, 0.08);
    }
  }

  playSound(kind = 'mine') {
    if (!this.soundEnabled) return;

    try {
      this.ensureAudioContext();
      if (!this.audioContext || this.audioContext.state === 'closed') return;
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
    performance.mark('cf:scene-create-start');
    const { width, height } = this.scale;
    this.loadGameState();
    this.input.once('pointerdown', () => this.startBgm());
    this.input.keyboard?.once('keydown', () => this.startBgm());
    this.events.once('shutdown', () => this.stopBgm());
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
    // Keep the lightweight Phaser crystal on the title screen. The optional
    // Three.js renderer is loaded only after the player starts or resumes a session.
    this.crystal3D = null;
    this.crystal3DLoadPromise = null;
    this.crystal3DLoadCancelled = false;
    this.events.once('shutdown', () => {
      this.crystal3DLoadCancelled = true;
    });
    // Preserve the Phaser sprite as the fallback and its dedicated input Zone.
    this.updateCrystalEvolution();

    this.crystalHitArea = this.add.zone(width / 2, 244, 190, 190)
      .setDepth(10)
      .setInteractive({ useHandCursor: true });

    this.crystalHitArea.on('pointerdown', (pointer) => {
      if (!this.input.enabled) return;
      this.collectCrystal(pointer);
      this.crystal3D?.pulse();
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
      this.crystal3D?.pulse();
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
        updatePrestigeAvailability();
        if (typeof renderMissionShop === 'function' && missionShopPanel && !missionShopPanel.hidden) renderMissionShop();
        if (typeof renderPrestigePanel === 'function' && prestigePanel && !prestigePanel.hidden) renderPrestigePanel();
        const production = this.getProductionPerSecond();
        if (production > 0 && !this.isOfflineRewardPending) {
          this.crystals += production;
          this.stats.crystalsEarned += production;
          updatePrestigeAvailability();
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
    performance.mark('cf:scene-create-end');
    performance.measure('CF: GameScene.create', 'cf:scene-create-start', 'cf:scene-create-end');
    // Keep the simulation and autosave timers stopped until the player chooses
    // Continue or starts a new game from the title screen.
    this.scene.pause();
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
      ...(save.version >= 9 ? { prestigeCount: save.prestigeCount, prestigePoints: save.prestigePoints, prestigeUpgrades: save.prestigeUpgrades } : {}),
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
    if (![1, 2, 3, 4, 5, 6, 7, 8, 9].includes(save?.version)) return null;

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
          this.getSaveChecksum(save) !== save.checksum) return null;
    }

    const autoMiners = Math.floor(fields.autoMiners + fields.legacyCrystalDrills * 5);
    if (!Number.isSafeInteger(autoMiners) || autoMiners > 1e6) return null;

    return { ...migrateSaveData(save), fields, stats, autoMiners };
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
    this.prestigeCount = save.version >= 9 ? save.prestigeCount : 0;
    this.prestigePoints = save.version >= 9 ? save.prestigePoints : 0;
    this.prestigeUpgrades = save.version >= 9 ? [...save.prestigeUpgrades] : [];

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
      this.offlineReward = calculateOfflineReward(this.offlineElapsedSeconds, this.offlineProductionPerSecond);
      this.isOfflineRewardPending = this.offlineElapsedSeconds > 0;
    }
  }

  loadGameState() {
    try {
      const primaryRaw = window.localStorage.getItem(this.saveKey);
      const backupRaw = window.localStorage.getItem(this.backupSaveKey);
      this.hasStoredSave = Boolean(primaryRaw || backupRaw);
      const recovery = recoverSave(primaryRaw, backupRaw, (raw) => this.parseAndValidateSave(raw));
      const save = recovery.save;
      this.saveRecovered = recovery.recovered;
      this.saveAvailable = recovery.available;

      if (!save) return;

      this.applySave(save);
      this.hasContinueData = true;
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
        version: 9,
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
        prestigeCount: this.prestigeCount,
        prestigePoints: this.prestigePoints,
        prestigeUpgrades: this.prestigeUpgrades,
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

    // The Three.js canvas is a separate DOM layer above the Phaser canvas.
    // Hide it for the entire lifetime of this modal, including when the 3D
    // renderer finishes loading after the offline reward has already opened.
    document.querySelector('#game-root')?.classList.add('has-offline-reward');
    this.crystal3D?.setVisible(false);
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
      document.querySelector('#game-root')?.classList.remove('has-offline-reward');
      this.crystal3D?.setVisible(true);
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
    return calculatePurchaseCosts(this);
  }

  getPrestigeRequirement() {
    if (this.prestigeCount < PRESTIGE_REQUIREMENTS.length) {
      return PRESTIGE_REQUIREMENTS[this.prestigeCount];
    }
    return PRESTIGE_REQUIREMENTS[PRESTIGE_REQUIREMENTS.length - 1]
      + (this.prestigeCount - PRESTIGE_REQUIREMENTS.length + 1) * PRESTIGE_INCREMENT_AFTER_FOURTH;
  }

  getPrestigeMultipliers() {
    return this.prestigeUpgrades.reduce((total, id) => {
      const upgrade = PRESTIGE_UPGRADE_DEFINITIONS.find((item) => item.id === id);
      if (!upgrade) return total;
      total.click += upgrade.click;
      total.production += upgrade.production;
      return total;
    }, { click: 1, production: 1 });
  }

  getBaseProductionPerSecond() {
    return calculateProductionPerSecond({ autoMiners: this.autoMiners, minerUpgradeLevel: this.minerUpgradeLevel, prestigeMultiplier: this.getPrestigeMultipliers().production });
  }

  buyPrestigeUpgrade(upgradeId) {
    const upgrade = PRESTIGE_UPGRADE_DEFINITIONS.find((item) => item.id === upgradeId);
    if (!canUnlockSkill(upgrade, this.prestigeUpgrades, this.prestigePoints)) return false;
    this.prestigePoints -= upgrade.cost;
    this.prestigeUpgrades.push(upgradeId);
    this.playSound('upgrade');
    this.saveGameState();
    this.updateShopUI();
    if (typeof renderPrestigePanel === 'function' && prestigePanel && !prestigePanel.hidden) renderPrestigePanel();
    return true;
  }

  performPrestige() {
    const requirement = this.getPrestigeRequirement();
    if (this.crystals < requirement || this.prestigeCount >= 1e6) return false;

    // Keep crystals above the current threshold as the post-prestige balance.
    this.crystals -= requirement;
    this.prestigeCount += 1;
    this.prestigePoints = Math.min(1e9, this.prestigePoints + 1);

    Object.assign(this, createPrestigeResetState(this, this.prestigeCount, this.prestigePoints, createDailyMissionState()));

    this.playSound('reward');
    this.updateResourceDisplay();
    this.updateShopUI();
    this.updateCrystalEvolution();
    this.saveGameState();
    if (typeof renderPrestigePanel === 'function') renderPrestigePanel();
    if (typeof renderDailyMissions === 'function' && dailyMissionsPanel && !dailyMissionsPanel.hidden) renderDailyMissions();
    if (typeof renderMissionShop === 'function' && missionShopPanel && !missionShopPanel.hidden) renderMissionShop();
    return true;
  }

  getActiveBoostMultiplier(type) {
    const boost = this.activeBoosts?.[type];
    return boost && boost.endsAt > Date.now() ? 2 : 1;
  }

  getProductionPerSecond() {
    return calculateProductionPerSecond({ autoMiners: this.autoMiners, minerUpgradeLevel: this.minerUpgradeLevel, prestigeMultiplier: this.getPrestigeMultipliers().production, boostMultiplier: this.getActiveBoostMultiplier('production') });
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
    if (cost === undefined) return;
    const remaining = purchaseBalance(this.crystals, cost);
    if (remaining === null) return;

    this.crystals = remaining;
    if (type === 'autoMiner') { this.autoMiners += 1; this.stats.facilitiesBought += 1; this.recordDailyProgress('facilitiesBought', 1, false); }
    if (type === 'pickaxe') { this.pickaxeLevel += 1; this.stats.upgradesBought += 1; this.recordDailyProgress('upgradesBought', 1, false); }
    if (type === 'minerUpgrade') { this.minerUpgradeLevel += 1; this.stats.upgradesBought += 1; this.recordDailyProgress('upgradesBought', 1, false); }
    advanceTutorial(type);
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
      if (!getUnlockedBadgeIds(this.stats.crystalsEarned, this.getBadges()).includes(badge.id) || this.unlockedBadges.has(badge.id)) continue;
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
    return getCrystalStage(this.stats.crystalsEarned, stages);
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
    this.crystal3D?.setStage(stage.key);

    if (this.crystalSprite && this.crystalSprite.texture.key !== this.getCrystalTextureKey()) {
      this.createCrystalTexture(stage.key);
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
      this.crystal3D?.pulse();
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
    const prestigeMultipliers = this.getPrestigeMultipliers();
    const ja = this.language === 'ja';
    const affordability = Object.keys(costs)
      .map((type) => this.crystals >= costs[type] ? '1' : '0')
      .join('');
    const stateSignature = [
      this.language,
      this.autoMiners,
      this.pickaxeLevel,
      this.minerUpgradeLevel,
      this.getPrestigeMultipliers().click,
      this.getPrestigeMultipliers().production,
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
        details: `${ja ? '所持' : 'OWNED'}: ${this.autoMiners} / ${ja ? '購入後' : 'NEXT'}: +${Math.floor((1 + this.minerUpgradeLevel) * prestigeMultipliers.production)} ${ja ? '個/秒' : 'CRYSTALS / SEC'}`,
      },
      pickaxe: {
        title: `${ja ? 'ツルハシ強化' : 'PICKAXE UPGRADE'} · ${costs.pickaxe.toLocaleString()}`,
        details: `${ja ? 'クリック威力' : 'POWER'}: +${Math.floor((1 + this.pickaxeLevel) * prestigeMultipliers.click)} / ${ja ? '次' : 'NEXT'}: +${Math.floor((2 + this.pickaxeLevel) * prestigeMultipliers.click)} ${ja ? '個' : 'PER CLICK'}`,
      },
      minerUpgrade: {
        title: `${ja ? '採掘機強化' : 'AUTO MINER UPGRADE'} · ${costs.minerUpgrade.toLocaleString()}`,
        details: `${ja ? '1台あたり' : 'EACH MINER'}: +${Math.floor((1 + this.minerUpgradeLevel) * prestigeMultipliers.production)} / ${ja ? '強化後' : 'AFTER'}: +${Math.floor((2 + this.minerUpgradeLevel) * prestigeMultipliers.production)} ${ja ? '個/秒' : 'CRYSTALS / SEC'}`,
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

  loadCrystal3D() {
    if (this.crystal3D || this.crystal3DLoadPromise || this.crystal3DLoadCancelled) return;

    const crystal = this.crystalSprite;
    if (!crystal || !crystal.active) return;

    this.crystal3DLoadPromise = import('./game/systems/crystal-3d.js')
      .then(({ createCrystal3D }) => {
        // A scene can be shut down or restarted while the chunk is downloading.
        // Never attach a renderer to a stale scene instance.
        if (this.crystal3DLoadCancelled || !crystal.active) return;

        this.crystal3D = createCrystal3D(this);
        crystal.setAlpha(this.crystal3D ? 0 : 1);
        this.updateCrystalEvolution();
      })
      .catch((error) => {
        console.warn('3D crystal renderer could not be loaded; using the Phaser renderer.', error);
        if (crystal.active) crystal.setAlpha(1);
      });
  }

  createCrystalTexture(stageKey = this.getCrystalStageInfo().key) {
    createCrystalTexture(this, stageKey);
  }

  collectCrystal(pointer) {
    if (!this.input.enabled) return;
    const amount = Math.floor((1 + this.pickaxeLevel) * this.getPrestigeMultipliers().click * this.getActiveBoostMultiplier('click'));
    this.crystals += amount;
    this.stats.manualMines += 1;
    this.stats.crystalsEarned += amount;
    advanceTutorial('crystal');
    updatePrestigeAvailability();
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

performance.mark('cf:phaser-constructor-start');
const game = new Phaser.Game(createGameConfig(Phaser, GameScene));
performance.mark('cf:phaser-constructor-return');
performance.measure('CF: Phaser.Game constructor synchronous', 'cf:phaser-constructor-start', 'cf:phaser-constructor-return');

// Optional Phaser runtime diagnostics. This block is inert unless ?cfperf=1
// created the diagnostics object in index.html.
const phaserDiagnostics = window.__CF_PERF_DIAGNOSTICS__?.phaser;
if (phaserDiagnostics) {
  const wrapTimedMethod = (target, methodName, metric) => {
    const original = target?.[methodName];
    if (typeof original !== 'function' || original.__cfPerfWrapped) return false;

    const wrapped = function (...args) {
      const startedAt = performance.now();
      try {
        return original.apply(this, args);
      } finally {
        const duration = performance.now() - startedAt;
        metric.count += 1;
        metric.totalMs += duration;
        metric.maxMs = Math.max(metric.maxMs, duration);
        if (metric.samples.length < 120) {
          metric.samples.push(Number(duration.toFixed(2)));
        }
      }
    };
    wrapped.__cfPerfWrapped = true;
    target[methodName] = wrapped;
    return true;
  };

  const attachPhaserDiagnostics = (scene) => {
    if (phaserDiagnostics.attached || !scene?.sys) return;
    phaserDiagnostics.attached = true;

    try {
      phaserDiagnostics.loopStepWrapped = wrapTimedMethod(game.loop, 'step', phaserDiagnostics.loopStep);
      phaserDiagnostics.renderWrapped = wrapTimedMethod(game.renderer, 'render', phaserDiagnostics.render);
      phaserDiagnostics.sceneStepWrapped = wrapTimedMethod(scene.sys, 'step', phaserDiagnostics.sceneStep);
      phaserDiagnostics.rendererType = game.renderer?.type ?? null;
      phaserDiagnostics.phaserVersion = Phaser.VERSION ?? null;

      // Time gameplay methods independently so frame gaps can be correlated
      // with mining, purchases, evolution effects, UI refreshes and local saves.
      const operationNames = [
        'collectCrystal',
        'purchase',
        'saveGameState',
        'updateCrystalEvolution',
        'updateShopUI',
        'updateResourceDisplay',
        'recordDailyProgress',
      ];
      phaserDiagnostics.operations ??= {};
      phaserDiagnostics.timeline ??= [];
      const recordOperation = (name, duration) => {
        const metric = phaserDiagnostics.operations[name] ??= {
          count: 0, totalMs: 0, maxMs: 0, samples: [],
        };
        metric.count += 1;
        metric.totalMs += duration;
        metric.maxMs = Math.max(metric.maxMs, duration);
        if (metric.samples.length < 200) metric.samples.push(Number(duration.toFixed(2)));
        if (duration >= 2 && phaserDiagnostics.timeline.length < 500) {
          phaserDiagnostics.timeline.push({
            time: Number(performance.now().toFixed(2)),
            name,
            durationMs: Number(duration.toFixed(2)),
          });
        }
      };
      for (const name of operationNames) {
        const original = scene[name];
        if (typeof original !== 'function' || original.__cfPerfWrapped) continue;
        const wrapped = function (...args) {
          const startedAt = performance.now();
          try {
            return original.apply(this, args);
          } finally {
            recordOperation(name, performance.now() - startedAt);
          }
        };
        wrapped.__cfPerfWrapped = true;
        scene[name] = wrapped;
      }
      scene.input?.on('pointerdown', () => {
        phaserDiagnostics.inputEvents ??= { pointerdown: 0, space: 0 };
        phaserDiagnostics.inputEvents.pointerdown += 1;
      });
      scene.input?.keyboard?.on('keydown-SPACE', () => {
        phaserDiagnostics.inputEvents ??= { pointerdown: 0, space: 0 };
        phaserDiagnostics.inputEvents.space += 1;
      });
    } catch (error) {
      phaserDiagnostics.errors.push(String(error));
    }
  };

  // The custom event is emitted at the end of GameScene.create().
  game.events.once('crystal-factory-scene-ready', attachPhaserDiagnostics);
  // Also cover the case where the scene finished creating before this listener.
  attachPhaserDiagnostics(game.scene?.keys?.GameScene);
}

let activeScene = null;
let sessionStarted = false;
let pendingAutoStart = false;
let pendingTutorial = false;
let tutorialStep = -1;
let leaderboardAttachedScene = null;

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

const playerButton = document.querySelector('#player-toggle');
const playerPanel = document.querySelector('#player-panel');
const playerClose = document.querySelector('#player-close');
const playerStatsContent = document.querySelector('#player-stats-content');
const playerBadgesCount = document.querySelector('#player-badges-count');
const playerBadgesContent = document.querySelector('#player-badges-content');
const playerSettingsContent = document.querySelector('#player-settings-content');
const playerDataStatus = document.querySelector('#player-data-status');
const playerImportFile = document.querySelector('#player-import-file');
const playerTabs = [...document.querySelectorAll('[data-player-tab]')];
const playerViews = [...document.querySelectorAll('[data-player-view]')];
const settingsButton = document.querySelector('#settings-toggle');
const settingsPanel = document.querySelector('#settings-panel');
const settingsClose = document.querySelector('#settings-close');
const settingsTitle = document.querySelector('#settings-title');
const settingsLanguageLabel = document.querySelector('#settings-language-label');
const settingsSoundLabel = document.querySelector('#settings-sound-label');
const settingsBgmLabel = document.querySelector('#settings-bgm-label');
const languageButton = document.querySelector('#language-toggle');
const soundButton = document.querySelector('#sound-toggle');
const bgmButton = document.querySelector('#bgm-toggle');
const bgmVolume = document.querySelector('#bgm-volume');
const bgmVolumeLabel = document.querySelector('#bgm-volume-label');
const bgmVolumeValue = document.querySelector('#bgm-volume-value');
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
const prestigeButton = document.querySelector('#prestige-toggle');
const prestigePanel = document.querySelector('#prestige-panel');
const prestigeClose = document.querySelector('#prestige-close');
const prestigeSummary = document.querySelector('#prestige-summary');
const prestigeBalance = document.querySelector('#prestige-balance');
const prestigeRequirement = document.querySelector('#prestige-requirement');
const prestigeProgress = document.querySelector('#prestige-progress');
const prestigeNext = document.querySelector('#prestige-next');
const prestigeReset = document.querySelector('#prestige-reset');
const prestigeTree = document.querySelector('#prestige-tree');

const badgesButton = document.querySelector('#badges-toggle');
const badgesPanel = document.querySelector('#badges-panel');
const badgesContent = document.querySelector('#badges-content');
const badgesCount = document.querySelector('#badges-count');
const closeBadges = document.querySelector('#badges-close');
const titleScreen = document.querySelector('#title-screen');
const titleContinueButton = document.querySelector('#continue-game');
const titleNewGameButton = document.querySelector('#new-game');
const titleSettingsButton = document.querySelector('#title-settings');
const titleStatus = document.querySelector('#title-status');
const titleConfirmPanel = document.querySelector('#new-game-confirm');
const titleConfirmCancel = document.querySelector('#cancel-new-game');
const titleConfirmAccept = document.querySelector('#confirm-new-game');
const titleConfirmError = document.querySelector('#new-game-error');

document.addEventListener('crystal-factory-world-champion-updated', (event) => {
  worldChampionStatus = typeof event.detail?.isWorldChampion === 'boolean'
    ? event.detail.isWorldChampion
    : null;
  if (!badgesPanel.hidden) renderBadges();
});


const tutorialGuide = document.querySelector('#tutorial-guide');
const tutorialArrow = document.querySelector('#tutorial-arrow');
const tutorialStepLabel = document.querySelector('#tutorial-step-label');
const tutorialTitle = document.querySelector('#tutorial-title');
const tutorialDescription = document.querySelector('#tutorial-description');
const tutorialSkip = document.querySelector('#tutorial-skip');

function renderTutorial() {
  if (tutorialStep < 0 || tutorialStep >= TUTORIAL_STEPS.length) return;
  const ja = getPreferredLanguage() === 'ja';
  const step = TUTORIAL_STEPS[tutorialStep];
  const positions = {
    crystal: [0.5, 0.469],
    autoMiner: [0.325, 0.702],
    pickaxe: [0.675, 0.702],
    minerUpgrade: [0.5, 0.842],
  };
  const gameRoot = document.querySelector('#game-root');
  const bounds = gameRoot.getBoundingClientRect();
  const [xRatio, yRatio] = positions[step.target];
  tutorialArrow.style.left = `${bounds.left + bounds.width * xRatio}px`;
  tutorialArrow.style.top = `${bounds.top + bounds.height * yRatio - 48}px`;
  tutorialArrow.style.transform = 'translate(-50%,-50%) rotate(90deg)';
  tutorialStepLabel.textContent = ja ? `チュートリアル · ${tutorialStep + 1} / ${TUTORIAL_STEPS.length}` : `TUTORIAL · ${tutorialStep + 1} / ${TUTORIAL_STEPS.length}`;
  tutorialTitle.textContent = ja ? step.titleJa : step.titleEn;
  tutorialDescription.textContent = ja ? step.descJa : step.descEn;
  tutorialGuide.hidden = false;
}

function startTutorial() {
  tutorialStep = 0;
  renderTutorial();
}

function finishTutorial() {
  tutorialStep = -1;
  tutorialGuide.hidden = true;
  try { localStorage.setItem('crystal-factory-tutorial-complete-v1', 'true'); } catch { /* Tutorial completion is optional. */ }
}

function advanceTutorial(action) {
  if (tutorialStep < 0) return;
  const current = TUTORIAL_STEPS[tutorialStep];
  if (current?.target !== action) return;
  tutorialStep += 1;
  if (tutorialStep >= TUTORIAL_STEPS.length) finishTutorial();
  else renderTutorial();
}

tutorialSkip.addEventListener('click', finishTutorial);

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

function createAvatarDataUri(avatar) {
  // Render avatars to PNG with Canvas instead of SVG data URLs. This avoids
  // Safari/iOS SVG decoding differences for the more decorative rarities.
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const scale = 2;
  ctx.scale(scale, scale);
  const rare = avatar.tier === 'rare';
  const epic = avatar.tier === 'epic';
  const legendary = avatar.tier === 'legendary';

  ctx.fillStyle = '#0c1b2e';
  ctx.fillRect(0, 0, 96, 96);

  const glow = ctx.createRadialGradient(48, 48, 4, 48, 48, 46);
  glow.addColorStop(0, avatar.color + 'b8');
  glow.addColorStop(1, avatar.color + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 96, 96);

  const polygon = (points, fill, stroke = null, lineWidth = 1) => {
    ctx.beginPath();
    points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
  };
  const crystal = [[48,8],[72,25],[82,57],[48,88],[14,57],[24,25]];
  const gradient = ctx.createLinearGradient(18, 12, 78, 84);
  gradient.addColorStop(0, avatar.light);
  gradient.addColorStop(.38, avatar.color);
  gradient.addColorStop(1, '#102b50');

  if (rare || epic || legendary) {
    ctx.beginPath();
    ctx.arc(48, 48, legendary ? 39 : epic ? 38 : 37, 0, Math.PI * 2);
    ctx.strokeStyle = avatar.color;
    ctx.lineWidth = legendary ? 1.4 : 1.8;
    ctx.setLineDash(legendary ? [2, 4] : epic ? [4, 5] : []);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (legendary) {
    ctx.beginPath();
    ctx.arc(48, 48, 33, 0, Math.PI * 2);
    ctx.strokeStyle = avatar.light;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  polygon(crystal, gradient, avatar.light, 1.8);
  polygon([[48,8],[48,88],[14,57],[24,25]], 'rgba(255,255,255,.18)');
  polygon([[48,8],[72,25],[48,49]], 'rgba(255,255,255,.44)');
  polygon([[48,49],[82,57],[48,88]], 'rgba(6,22,45,.30)');
  polygon([[48,8],[48,49],[24,25]], null, avatar.light, 0.7);
  polygon([[48,49],[72,25],[82,57]], null, avatar.light, 0.7);
  polygon([[48,49],[14,57],[48,88]], null, avatar.light, 0.7);

  ctx.beginPath();
  ctx.moveTo(34, 24);
  ctx.lineTo(45, 16);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.stroke();

  if (rare || epic || legendary) {
    const sparkles = legendary
      ? [[17,28],[78,22],[79,80],[48,14]]
      : epic ? [[48,14],[88,56],[14,26],[82,74]] : [[15,28],[80,75]];
    for (const [x, y] of sparkles) {
      ctx.beginPath();
      ctx.moveTo(x, y - 5); ctx.lineTo(x + 2, y - 2); ctx.lineTo(x + 5, y);
      ctx.lineTo(x + 2, y + 2); ctx.lineTo(x, y + 5); ctx.lineTo(x - 2, y + 2);
      ctx.lineTo(x - 5, y); ctx.lineTo(x - 2, y - 2); ctx.closePath();
      ctx.fillStyle = avatar.light;
      ctx.fill();
    }
  }
  return canvas.toDataURL('image/png');
}
function updatePlayerAvatarDisplay() {
  if (!activeScene) return;
  const avatar = PLAYER_AVATARS.find((item) => item.id === activeScene.avatarId) || PLAYER_AVATARS[0];
  const image = document.querySelector('#player-avatar-image');
  if (image) {
    image.src = createAvatarDataUri(avatar);
    image.alt = getPreferredLanguage() === 'ja' ? avatar.nameJa : avatar.nameEn;
  }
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

  const avatarHeading = document.createElement('h3');
  avatarHeading.className = 'mission-shop-category';
  avatarHeading.textContent = ja ? 'クリスタルアイコン' : 'CRYSTAL AVATARS';
  missionShopContent.append(avatarHeading);
  for (const avatar of PLAYER_AVATARS) {
    const owned = activeScene.ownedAvatarIds.includes(avatar.id);
    const equipped = activeScene.avatarId === avatar.id;
    const card = document.createElement('article');
    card.className = `mission-shop-item mission-avatar-item tier-${avatar.tier}`;
    const preview = document.createElement('img');
    preview.className = 'mission-avatar-preview';
    preview.alt = '';
    preview.src = createAvatarDataUri(avatar);
    const info = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = ja ? avatar.nameJa : avatar.nameEn;
    const description = document.createElement('p');
    description.textContent = `${avatar.tier.toUpperCase()} · ${owned ? (ja ? '所持済み' : 'OWNED') : avatar.cost + (ja ? ' ミッションポイント' : ' MISSION PTS')}`;
    info.append(title, description);
    const action = document.createElement('button');
    action.type = 'button';
    action.dataset.avatarId = avatar.id;
    action.disabled = equipped || (!owned && activeScene.missionPoints < avatar.cost);
    action.textContent = equipped ? (ja ? '装備中' : 'EQUIPPED') : owned ? (ja ? '装備する' : 'EQUIP') : (ja ? '購入する' : 'PURCHASE');
    card.append(preview, info, action);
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
  const avatarButton = event.target.closest('button[data-avatar-id]');
  if (avatarButton && activeScene) {
    const avatarId = avatarButton.dataset.avatarId;
    if (activeScene.ownedAvatarIds.includes(avatarId)) activeScene.equipPlayerAvatar(avatarId);
    else activeScene.buyPlayerAvatar(avatarId);
    renderMissionShop();
    return;
  }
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

let badgesUiPromise;
async function renderBadges() {
  if (!activeScene || !activeScene.sys.isActive()) return;
  badgesUiPromise ??= import('./badges-ui.js');
  const { renderBadges: render } = await badgesUiPromise;
  render({ activeScene, worldChampionStatus, getPreferredLanguage, MISSION_SHOP_BADGES, badgesCount, badgesContent });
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

function updatePrestigeAvailability() {
  const unlocked = Boolean(activeScene && activeScene.stats.crystalsEarned >= PRESTIGE_UNLOCK_LIFETIME_CRYSTALS);
  prestigeButton.hidden = !unlocked;
  if (!unlocked && !prestigePanel.hidden) hidePrestige();
}

let selectedPrestigeUpgrade = 'resonance';

function renderPrestigePanel() {
  if (!activeScene || !activeScene.sys.isActive()) return;
  updatePrestigeAvailability();
  const ja = getPreferredLanguage() === 'ja';
  const requirement = activeScene.getPrestigeRequirement();
  const balance = activeScene.crystals;
  const progress = Math.min(100, balance / requirement * 100);
  prestigeSummary.textContent = ja
    ? `転生回数：${activeScene.prestigeCount}回 · 永続ポイント：${activeScene.prestigePoints} pt`
    : `REBIRTHS: ${activeScene.prestigeCount} · PRESTIGE POINTS: ${activeScene.prestigePoints}`;
  prestigeBalance.textContent = ja ? `現在のクリスタル：${balance.toLocaleString()}` : `CURRENT CRYSTALS: ${balance.toLocaleString()}`;
  prestigeRequirement.textContent = ja ? `次の転生条件：${requirement.toLocaleString()} クリスタル` : `NEXT REBIRTH: ${requirement.toLocaleString()} CRYSTALS`;
  prestigeProgress.style.width = `${progress}%`;
  prestigeNext.textContent = ja
    ? `進捗：${progress.toFixed(1)}% · 転生後の残高：${Math.max(0, balance - requirement).toLocaleString()}`
    : `PROGRESS: ${progress.toFixed(1)}% · CARRYOVER: ${Math.max(0, balance - requirement).toLocaleString()}`;
  prestigeReset.disabled = balance < requirement;
  prestigeReset.textContent = balance >= requirement
    ? (ja ? '転生を実行する（+1 永続ポイント）' : 'REBIRTH NOW (+1 PRESTIGE POINT)')
    : (ja ? `あと ${(requirement - balance).toLocaleString()} 個で転生可能` : `${(requirement - balance).toLocaleString()} MORE CRYSTALS REQUIRED`);
  document.querySelector('#prestige-title').textContent = ja ? '転生システム' : 'PRESTIGE SYSTEM';
  document.querySelector('#prestige-tree-title').textContent = ja ? '永続強化スキルツリー' : 'PERMANENT SKILL TREE';
  document.querySelector('#prestige-tree-description').textContent = ja
    ? '左のスキル名を選択すると、右側に効果と解放条件が表示されます。'
    : 'Select a skill on the left to view its effects and unlock requirements.';
  document.querySelector('#prestige-note').textContent = ja
    ? '転生すると施設・通常アップグレード・ミッションポイント・一時ブーストがリセットされます。余剰クリスタル、実績、累計記録、永続強化は保持されます。'
    : 'Rebirth resets facilities, normal upgrades, mission points and temporary boosts. Carryover crystals, achievements, lifetime records and permanent skills are kept.';

  prestigeTree.replaceChildren();
  const layout = document.createElement('div');
  layout.className = 'prestige-layout';
  const nav = document.createElement('div');
  nav.className = 'prestige-nav';
  nav.setAttribute('aria-label', ja ? '永続強化スキル一覧' : 'Permanent upgrade skills');
  const detail = document.createElement('section');
  detail.className = 'prestige-detail';
  detail.setAttribute('aria-live', 'polite');

  const selected = PRESTIGE_UPGRADE_DEFINITIONS.some((item) => item.id === selectedPrestigeUpgrade)
    ? selectedPrestigeUpgrade : 'resonance';

  const showDetails = (upgradeId) => {
    selectedPrestigeUpgrade = upgradeId;
    const upgrade = PRESTIGE_UPGRADE_DEFINITIONS.find((item) => item.id === upgradeId);
    if (!upgrade) return;
    const owned = activeScene.prestigeUpgrades.includes(upgrade.id);
    const unlocked = upgrade.requires.every((id) => activeScene.prestigeUpgrades.includes(id));
    const canBuy = !owned && unlocked && activeScene.prestigePoints >= upgrade.cost;
    nav.querySelectorAll('[data-skill]').forEach((item) => {
      const active = item.dataset.skill === upgrade.id;
      item.classList.toggle('is-selected', active);
      item.setAttribute('aria-pressed', String(active));
    });
    detail.replaceChildren();
    const eyebrow = document.createElement('small');
    eyebrow.className = 'prestige-detail-eyebrow';
    eyebrow.textContent = ja ? 'PERMANENT UPGRADE' : 'PERMANENT UPGRADE';
    const title = document.createElement('h3');
    title.textContent = ja ? upgrade.nameJa : upgrade.nameEn;
    const description = document.createElement('p');
    description.className = 'prestige-detail-description';
    description.textContent = ja ? upgrade.descJa : upgrade.descEn;
    const status = document.createElement('p');
    status.className = 'prestige-detail-status';
    status.textContent = owned ? (ja ? '解放済み · 永続効果' : 'UNLOCKED · PERMANENT')
      : unlocked ? (ja ? '前提条件クリア' : 'REQUIREMENTS MET')
      : (ja ? '前提スキルを先に解放してください' : 'Unlock the prerequisite skills first.');
    const cost = document.createElement('p');
    cost.className = 'prestige-detail-cost';
    cost.textContent = ja ? `必要ポイント：${upgrade.cost} pt · 所持：${activeScene.prestigePoints} pt`
      : `COST: ${upgrade.cost} PT · AVAILABLE: ${activeScene.prestigePoints} PT`;
    const buy = document.createElement('button');
    buy.type = 'button';
    buy.className = 'prestige-detail-buy';
    buy.dataset.prestigeUpgrade = upgrade.id;
    buy.disabled = !canBuy;
    buy.textContent = owned ? (ja ? '解放済み' : 'UNLOCKED')
      : canBuy ? (ja ? 'スキルを解放' : 'UNLOCK SKILL')
      : (ja ? '解放条件を満たしていません' : 'REQUIREMENTS NOT MET');
    detail.append(eyebrow, title, description, status, cost, buy);
  };

  for (const upgrade of PRESTIGE_UPGRADE_DEFINITIONS) {
    const owned = activeScene.prestigeUpgrades.includes(upgrade.id);
    const node = document.createElement('button');
    node.type = 'button';
    node.className = `prestige-node${owned ? ' is-owned' : ''}`;
    node.dataset.skill = upgrade.id;
    node.setAttribute('aria-label', ja ? upgrade.nameJa : upgrade.nameEn);
    const label = document.createElement('span');
    label.textContent = ja ? upgrade.nameJa : upgrade.nameEn;
    node.append(label);
    node.addEventListener('click', () => showDetails(upgrade.id));
    nav.append(node);
  }
  layout.append(nav, detail);
  prestigeTree.append(layout);
  showDetails(selected);
}

function openPrestige() {
  renderPrestigePanel();
  setPanelVisibility(prestigePanel, true);
}
function hidePrestige() {
  setPanelVisibility(prestigePanel, false);
}
prestigeButton.addEventListener('click', openPrestige);
prestigeClose.addEventListener('click', hidePrestige);
prestigePanel.addEventListener('click', (event) => {
  if (event.target === prestigePanel) hidePrestige();
});
prestigeReset.addEventListener('click', () => {
  if (!activeScene || activeScene.crystals < activeScene.getPrestigeRequirement()) return;
  const ja = getPreferredLanguage() === 'ja';
  const requirement = activeScene.getPrestigeRequirement().toLocaleString();
  const carryover = (activeScene.crystals - activeScene.getPrestigeRequirement()).toLocaleString();
  const message = ja
    ? `転生を実行しますか？\n\n必要数：${requirement}\n転生後のクリスタル：${carryover}\n永続ポイント：+1\n\n施設・通常強化・ミッションポイント・一時ブーストはリセットされます。`
    : `Start rebirth?\n\nCost: ${requirement}\nCrystal carryover: ${carryover}\nPrestige points: +1\n\nFacilities, normal upgrades, mission points and temporary boosts will reset.`;
  if (window.confirm(message)) activeScene.performPrestige();
});
prestigeTree.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-prestige-upgrade]');
  if (button && activeScene?.buyPrestigeUpgrade(button.dataset.prestigeUpgrade)) renderPrestigePanel();
});

function getPreferredLanguage() {
  return localStorage.getItem('crystal-factory-language') === 'en' ? 'en' : 'ja';
}

function updateTitleScreen() {
  const ja = getPreferredLanguage() === 'ja';
  const ready = Boolean(activeScene);
  const canContinue = Boolean(activeScene?.hasContinueData);
  titleScreen.setAttribute('aria-hidden', 'false');
  titleContinueButton.hidden = !canContinue;
  titleContinueButton.disabled = !ready;
  titleNewGameButton.disabled = !ready;
  titleSettingsButton.disabled = false;
  titleStatus.textContent = !ready
    ? (ja ? 'ゲームを読み込んでいます…' : 'Loading game…')
    : canContinue
      ? (ja ? '前回のセーブデータが見つかりました。' : 'A previous save was found.')
      : (ja ? '新しい工場を建設しよう。' : 'Build a brand-new crystal factory.');
  document.querySelector('#title-eyebrow').textContent = ja
    ? '幻想的なクリスタル・ファクトリー'
    : 'A MYSTICAL CRYSTAL IDLE GAME';
  document.querySelector('#title-tagline').textContent = ja
    ? '結晶の輝きから、あなただけの工場を。'
    : 'Build your own factory from the light of crystals.';
  titleContinueButton.textContent = ja ? 'つづきから' : 'CONTINUE';
  titleNewGameButton.textContent = ja ? 'はじめる' : 'NEW GAME';
  titleSettingsButton.textContent = ja ? '設定' : 'SETTINGS';

  document.querySelector('#new-game-warning-label').textContent = ja ? 'データリセットの警告' : 'DATA RESET WARNING';
  document.querySelector('#new-game-confirm-title').textContent = ja
    ? '新しいゲームを開始しますか？'
    : 'START A NEW GAME?';
  document.querySelector('#new-game-confirm-description').textContent = ja
    ? '現在のゲームデータはすべて削除され、元に戻すことはできません。'
    : 'All current game progress will be permanently deleted and cannot be recovered.';
  document.querySelector('#new-game-warning-list').innerHTML = ja
    ? '<li>所持クリスタル・施設・アップグレード</li><li>レベル・転生回数・転生強化</li><li>実績・バッジ・ミッションの進行状況</li><li>統計・その他すべてのゲーム進行データ</li>'
    : '<li>Crystals, facilities, and upgrades</li><li>Levels, prestige count, and prestige upgrades</li><li>Achievements, badges, and mission progress</li><li>Statistics and all other gameplay progress</li>';
  document.querySelector('#new-game-settings-note').textContent = ja
    ? 'BGM・効果音・言語設定は維持されます。'
    : 'BGM, sound effects, and language settings will be kept.';
  titleConfirmError.textContent = ja
    ? '保存データを削除できませんでした。ブラウザーのストレージ設定を確認してください。'
    : 'Could not remove the saved data. Check your browser storage settings and try again.';
  titleConfirmCancel.textContent = ja ? 'キャンセル' : 'CANCEL';
  titleConfirmAccept.textContent = ja ? 'すべて削除して開始' : 'DELETE ALL & START';
}

function startSession() {
  if (!activeScene) return;
  sessionStarted = true;
  titleConfirmPanel.hidden = true;
  titleConfirmPanel.setAttribute('aria-hidden', 'true');
  titleScreen.hidden = true;
  titleScreen.setAttribute('aria-hidden', 'true');
  activeScene.ensureDailyMissionState();
  activeScene.scene.resume();
  activeScene.loadCrystal3D();
  activeScene.startBgm();
  if (pendingTutorial) {
    pendingTutorial = false;
    startTutorial();
  }
}

function requestNewGame() {
  if (!activeScene) return;
  if (activeScene.hasStoredSave) {
    titleConfirmError.hidden = true;
    titleConfirmPanel.hidden = false;
    titleConfirmPanel.setAttribute('aria-hidden', 'false');
    titleConfirmCancel.focus();
    return;
  }
  pendingTutorial = true;
  startSession();
}

function confirmNewGame() {
  if (!activeScene) return;
  try {
    localStorage.removeItem(activeScene.saveKey);
    localStorage.removeItem(activeScene.backupSaveKey);
  } catch (error) {
    titleConfirmError.hidden = false;
    return;
  }

  pendingAutoStart = true;
  pendingTutorial = true;
  titleConfirmPanel.hidden = true;
  titleConfirmPanel.setAttribute('aria-hidden', 'true');
  titleScreen.hidden = true;
  titleScreen.setAttribute('aria-hidden', 'true');
  activeScene.scene.restart({ newGame: true });
}

function updateToolbarLabels() {
  const ja = getPreferredLanguage() === 'ja';
  const soundEnabled = localStorage.getItem('crystal-factory-sound') !== 'off';
  const bgmEnabled = localStorage.getItem('crystal-factory-bgm') !== 'off';
  const bgmVolumePercent = Math.round(Math.min(1, Math.max(0, Number(localStorage.getItem('crystal-factory-bgm-volume') ?? 0.35))) * 100);
  settingsButton.textContent = ja ? '設定' : 'Settings';
  playerButton.textContent = ja ? 'プレイヤー' : 'Player';
  document.querySelector('#player-title').textContent = ja ? 'プレイヤー' : 'PLAYER';
  playerTabs.forEach((button) => {
    const labels = { overview: ja ? '概要' : 'OVERVIEW', statistics: ja ? '統計' : 'STATISTICS', badges: ja ? '実績' : 'BADGES', settings: ja ? '設定' : 'SETTINGS', data: ja ? 'データ管理' : 'DATA' };
    button.textContent = labels[button.dataset.playerTab];
  });
  settingsTitle.textContent = ja ? '設定' : 'SETTINGS';
  settingsClose.setAttribute('aria-label', ja ? '閉じる' : 'Close');
  settingsLanguageLabel.textContent = ja ? '言語' : 'Language';
  settingsSoundLabel.textContent = ja ? '効果音' : 'Sound effects';
  settingsLanguageLabel.nextElementSibling.textContent = ja ? '表示する言語を選択します。' : 'Choose the display language.';
  settingsSoundLabel.nextElementSibling.textContent = ja ? 'ゲーム内の効果音を切り替えます。' : 'Turn game sound effects on or off.';
  settingsBgmLabel.textContent = 'BGM';
  settingsBgmLabel.nextElementSibling.textContent = ja ? '幻想的なアンビエント音楽を再生します。' : 'Play a mysterious, ambient crystal soundtrack.';
  bgmVolumeLabel.textContent = ja ? '音量' : 'Volume';
  bgmButton.textContent = bgmEnabled ? (ja ? 'BGM: ON' : 'Music: ON') : (ja ? 'BGM: OFF' : 'Music: OFF');
  bgmVolume.value = String(bgmVolumePercent);
  bgmVolumeValue.value = bgmVolumePercent + '%';
  languageButton.textContent = ja ? 'Language: 日本語' : 'Language: English';
  soundButton.textContent = soundEnabled ? (ja ? '効果音: ON' : 'Sound: ON') : (ja ? '効果音: OFF' : 'Sound: OFF');
  statsButton.textContent = ja ? '統計' : 'Statistics';
  badgesButton.textContent = ja ? 'バッジ' : 'Badges';
  dailyMissionsButton.textContent = ja ? 'ミッション' : 'Missions';
  missionShopButton.textContent = ja ? 'ミッションショップ' : 'MISSION SHOP';
  prestigeButton.textContent = ja ? '転生' : 'PRESTIGE';
  prestigeClose.setAttribute('aria-label', ja ? '閉じる' : 'Close');
  missionShopClose.setAttribute('aria-label', ja ? '閉じる' : 'Close');
  document.querySelector('#mission-shop-title').textContent = ja ? 'ミッションショップ' : 'MISSION SHOP';
  document.querySelector('#mission-shop-note').textContent = ja ? 'ミッションポイントで限定バッジ・一時ブースト・クリスタルアイコンを交換できます。' : 'Exchange mission points for exclusive badges, temporary boosts, and crystal avatars.';
  if (!missionShopPanel.hidden) renderMissionShop();
  if (!prestigePanel.hidden) renderPrestigePanel();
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
  document.querySelector('#stats-title').textContent = ja ? 'ゲーム統計' : 'GAME STATISTICS';
  updateTitleScreen();
}

let statisticsUiPromise;
async function renderStatistics() {
  if (!activeScene || !activeScene.sys.isActive()) return;
  statisticsUiPromise ??= import('./statistics-ui.js');
  const { renderStatistics: render } = await statisticsUiPromise;
  render({ activeScene, getPreferredLanguage, statsContent });
}

function updatePlayerOverview() {
  if (!activeScene) return;
  const data = activeScene.getStatistics();
  const ja = getPreferredLanguage() === 'ja';
  const unlockedBadges = activeScene.getBadges().filter((badge) => data.crystalsEarned >= badge.threshold).length
    + activeScene.purchasedMissionBadges.length + (worldChampionStatus === true ? 1 : 0);
  document.querySelector('#player-name').textContent = ja ? 'ローカルプレイヤー' : 'LOCAL PLAYER';
  document.querySelector('#player-rank').textContent = ja ? 'FACTORY EXPLORER' : 'FACTORY EXPLORER';
  document.querySelector('#player-level').textContent = ja ? 'ローカルセーブ' : 'LOCAL SAVE';
  document.querySelector('#player-metric-crystals-label').textContent = ja ? '累計獲得クリスタル' : 'LIFETIME CRYSTALS';
  document.querySelector('#player-metric-crystals').textContent = data.crystalsEarned.toLocaleString();
  document.querySelector('#player-metric-prestige-label').textContent = ja ? '転生回数' : 'PRESTIGE COUNT';
  document.querySelector('#player-metric-prestige').textContent = ja ? `${activeScene.prestigeCount} 回` : String(activeScene.prestigeCount);
  document.querySelector('#player-metric-time-label').textContent = ja ? 'プレイ時間' : 'PLAY TIME';
  document.querySelector('#player-metric-time').textContent = ja
    ? `${Math.floor(data.playSeconds / 3600)}時間 ${Math.floor(data.playSeconds % 3600 / 60)}分`
    : `${Math.floor(data.playSeconds / 3600)}h ${Math.floor(data.playSeconds % 3600 / 60)}m`;
  document.querySelector('#player-metric-badges-label').textContent = ja ? '獲得バッジ' : 'BADGES UNLOCKED';
  document.querySelector('#player-metric-badges').textContent = String(unlockedBadges);
  document.querySelector('#player-statistics-heading').textContent = ja ? 'ゲーム統計' : 'GAME STATISTICS';
  document.querySelector('#player-badges-heading').textContent = ja ? 'バッジコレクション' : 'BADGE COLLECTION';
  document.querySelector('#player-settings-heading').textContent = ja ? 'ゲーム設定' : 'GAME SETTINGS';
  document.querySelector('#player-data-heading').textContent = ja ? 'データ管理' : 'DATA MANAGEMENT';
  document.querySelector('#player-data-description').textContent = ja
    ? 'セーブデータをファイルに保存したり、バックアップから復元できます。'
    : 'Export your save to a file or restore progress from a backup file.';
  document.querySelector('#player-export').textContent = ja ? 'セーブデータをエクスポート' : 'EXPORT SAVE DATA';
  document.querySelector('#player-import').textContent = ja ? 'セーブデータをインポート' : 'IMPORT SAVE DATA';
  document.querySelector('#player-data-note').textContent = ja
    ? 'ゲームデータはこのブラウザ内に保存されています。別端末とは自動同期されません。インポートすると現在の進行状況が置き換わります。'
    : 'Game data is stored in this browser and is not synced across devices. Importing replaces the current progress.';
}

async function renderPlayerTab(tab) {
  const ja = getPreferredLanguage() === 'ja';
  playerTabs.forEach((button) => {
    const active = button.dataset.playerTab === tab;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', String(active));
  });
  playerViews.forEach((view) => { view.hidden = view.dataset.playerView !== tab; });
  if (tab === 'overview') { updatePlayerOverview(); updatePlayerAvatarDisplay(); }
  if (tab === 'statistics') {
    document.querySelector('#player-statistics-heading').textContent = ja ? 'ゲーム統計' : 'GAME STATISTICS';
    if (activeScene?.sys.isActive()) {
      statisticsUiPromise ??= import('./statistics-ui.js');
      const { renderStatistics: render } = await statisticsUiPromise;
      render({ activeScene, getPreferredLanguage, statsContent: playerStatsContent });
    }
  }
  if (tab === 'badges') {
    document.querySelector('#player-badges-heading').textContent = ja ? 'バッジコレクション' : 'BADGE COLLECTION';
    if (activeScene?.sys.isActive()) {
      badgesUiPromise ??= import('./badges-ui.js');
      const { renderBadges: render } = await badgesUiPromise;
      render({
        activeScene, worldChampionStatus, getPreferredLanguage, MISSION_SHOP_BADGES,
        badgesCount: playerBadgesCount, badgesContent: playerBadgesContent,
      });
    }
  }
  if (tab === 'settings') updateToolbarLabels();
  if (tab === 'data') {
    playerDataStatus.textContent = !activeScene?.hasStoredSave
      ? (ja ? 'セーブデータはまだありません。ゲームを開始すると自動保存されます。' : 'No save data yet. Progress is saved automatically after starting a game.')
      : activeScene.saveAvailable
        ? (ja ? 'セーブデータの状態：利用可能' : 'Save status: available')
        : (ja ? 'セーブデータの状態：確認が必要' : 'Save status: attention required');
  }
}

function openPlayerPanel(tab = 'overview') {
  updatePlayerOverview();
  updatePlayerAvatarDisplay();
  // Reuse the existing settings controls so preferences keep their current behavior.
  if (!playerSettingsContent.contains(document.querySelector('#settings-language-label'))) {
    playerSettingsContent.append(document.querySelector('#settings-panel .settings-content'));
  }
  playerPanel.hidden = false;
  playerPanel.setAttribute('aria-hidden', 'false');
  renderPlayerTab(tab);
  playerClose.focus();
}

function hidePlayerPanel() {
  playerPanel.hidden = true;
  playerPanel.setAttribute('aria-hidden', 'true');
}

playerButton.addEventListener('click', () => openPlayerPanel('overview'));
playerClose.addEventListener('click', hidePlayerPanel);
playerPanel.addEventListener('click', (event) => {
  if (event.target === playerPanel) hidePlayerPanel();
});
playerTabs.forEach((button) => button.addEventListener('click', () => renderPlayerTab(button.dataset.playerTab)));
playerPanel.addEventListener('click', (event) => {
  const quickAction = event.target.closest('[data-player-tab]');
  if (quickAction && !quickAction.matches('.player-tabs button')) renderPlayerTab(quickAction.dataset.playerTab);
});

document.querySelector('#player-export').addEventListener('click', () => {
  if (!activeScene) return;
  if (!activeScene.hasStoredSave && !sessionStarted) {
    playerDataStatus.textContent = getPreferredLanguage() === 'ja'
      ? 'まだセーブデータがありません。ゲームを開始してからエクスポートしてください。'
      : 'No save data yet. Start a game before exporting.';
    return;
  }
  activeScene.saveGameState();
  const saveData = localStorage.getItem(activeScene.saveKey);
  if (!saveData) {
    playerDataStatus.textContent = getPreferredLanguage() === 'ja' ? 'エクスポートできるセーブデータがありません。' : 'No save data is available to export.';
    return;
  }
  const payload = {
    format: 'crystal-factory-save',
    exportedAt: new Date().toISOString(),
    saveData,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `crystal-factory-save-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
  playerDataStatus.textContent = getPreferredLanguage() === 'ja' ? 'セーブデータをエクスポートしました。' : 'Save data exported.';
});

document.querySelector('#player-import').addEventListener('click', () => playerImportFile.click());
playerImportFile.addEventListener('change', async () => {
  const file = playerImportFile.files?.[0];
  if (!file || !activeScene) return;
  try {
    if (file.size > 2 * 1024 * 1024) throw new Error('file-too-large');
    const text = await file.text();
    let rawSave = text;
    try {
      const payload = JSON.parse(text);
      if (payload?.format === 'crystal-factory-save' && typeof payload.saveData === 'string') rawSave = payload.saveData;
    } catch { /* Raw save JSON is also supported. */ }
    const validated = activeScene.parseAndValidateSave(rawSave);
    if (!validated) throw new Error('invalid-save');
    const ja = getPreferredLanguage() === 'ja';
    if (!window.confirm(ja
      ? 'このファイルのセーブデータを読み込みますか？現在の進行状況は置き換わります。'
      : 'Import this save file? Your current progress will be replaced.')) return;
    const current = localStorage.getItem(activeScene.saveKey);
    if (current) localStorage.setItem(activeScene.backupSaveKey, current);
    localStorage.setItem(activeScene.saveKey, rawSave);
    playerDataStatus.textContent = ja ? '読み込みました。ゲームを再読み込みします。' : 'Save imported. Reloading the game.';
    window.setTimeout(() => window.location.reload(), 500);
  } catch (error) {
    playerDataStatus.textContent = getPreferredLanguage() === 'ja'
      ? '読み込めませんでした。対応したセーブデータか確認してください。'
      : 'Import failed. Please choose a valid CRYSTAL FACTORY save file.';
  } finally {
    playerImportFile.value = '';
  }
});

async function activateScene(scene) {
  if (!scene) return;
  activeScene = scene;
  updatePrestigeAvailability();
  syncGameplayInputWithPanels();
  if (pendingAutoStart) {
    pendingAutoStart = false;
    startSession();
  } else {
    updateTitleScreen();
  }
  const client = await ensureLeaderboardClient();
  if (activeScene !== scene) return;
  // Phaser restarts the same scene instance for a new game. Do not re-submit
  // a reset score to the online leaderboard when that happens.
  if (leaderboardAttachedScene !== scene) {
    client.attachScene(scene);
    leaderboardAttachedScene = scene;
  }
  activeScene.language = getPreferredLanguage();
  activeScene.soundEnabled = localStorage.getItem('crystal-factory-sound') !== 'off';
  activeScene.bgmEnabled = localStorage.getItem('crystal-factory-bgm') !== 'off';
  activeScene.setBgmVolume(Number(localStorage.getItem('crystal-factory-bgm-volume') ?? 0.35));
  activeScene.refreshLanguage();
  updateToolbarLabels();
}

game.events.on('crystal-factory-scene-ready', activateScene);
const initiallyCreatedScene = game.scene.keys?.GameScene;
if (initiallyCreatedScene?.sys?.isActive()) activateScene(initiallyCreatedScene);

function openSettings() {
  openPlayerPanel('settings');
}
function hideSettings() {
  settingsPanel.hidden = true;
  settingsPanel.setAttribute('aria-hidden', 'true');
}
settingsButton.addEventListener('click', openSettings);
settingsClose.addEventListener('click', hideSettings);
titleSettingsButton.addEventListener('click', openSettings);
titleContinueButton.addEventListener('click', startSession);
titleNewGameButton.addEventListener('click', requestNewGame);
titleConfirmCancel.addEventListener('click', () => {
  titleConfirmPanel.hidden = true;
  titleConfirmPanel.setAttribute('aria-hidden', 'true');
  titleConfirmError.hidden = true;
  titleNewGameButton.focus();
});
titleConfirmAccept.addEventListener('click', confirmNewGame);
titleConfirmPanel.addEventListener('click', (event) => {
  if (event.target === titleConfirmPanel) {
    titleConfirmPanel.hidden = true;
    titleConfirmPanel.setAttribute('aria-hidden', 'true');
    titleConfirmError.hidden = true;
  }
});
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
  if (!playerPanel.hidden) {
    const activeTab = playerTabs.find((button) => button.classList.contains('is-active'))?.dataset.playerTab || 'overview';
    renderPlayerTab(activeTab);
  }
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

bgmButton.addEventListener('click', () => {
  const enabled = localStorage.getItem('crystal-factory-bgm') === 'off';
  localStorage.setItem('crystal-factory-bgm', enabled ? 'on' : 'off');
  if (activeScene?.sys.isActive()) activeScene.setBgmEnabled(enabled);
  updateToolbarLabels();
});

bgmVolume.addEventListener('input', () => {
  const volume = Number(bgmVolume.value) / 100;
  localStorage.setItem('crystal-factory-bgm-volume', String(volume));
  if (activeScene?.sys.isActive()) activeScene.setBgmVolume(volume);
  bgmVolumeValue.value = bgmVolume.value + '%';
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
  if (event.key === 'Escape' && !playerPanel.hidden) hidePlayerPanel();
  if (event.key === 'Escape' && !settingsPanel.hidden) hideSettings();
  if (event.key === 'Escape' && !statsPanel.hidden) hideStatistics();
  if (event.key === 'Escape' && !badgesPanel.hidden) hideBadges();
  if (event.key === 'Escape' && !dailyMissionsPanel.hidden) hideDailyMissions();
  if (event.key === 'Escape' && !missionShopPanel.hidden) hideMissionShop();
  if (event.key === 'Escape' && !prestigePanel.hidden) hidePrestige();
});

updateToolbarLabels();
updateTitleScreen();

window.addEventListener('beforeunload', () => {
  if (sessionStarted) game.scene.getScene('GameScene')?.saveGameState();
  game.destroy(true);
});

return game;
}

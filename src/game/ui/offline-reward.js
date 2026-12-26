import { formatCompactNumber } from '../../format-number.js';

export function formatOfflineDuration(totalSeconds) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m ${seconds}s`;
    return `${seconds}s`;
  }

export function showOfflineReward(scene, leaderboardClient) {
    const { width, height } = scene.scale;
    const ja = scene.language === 'ja';

    // The Three.js canvas is a separate DOM layer above the Phaser canvas.
    // Hide it for the entire lifetime of this modal, including when the 3D
    // renderer finishes loading after the offline reward has already opened.
    document.querySelector('#game-root')?.classList.add('has-offline-reward');
    scene.crystal3D?.setVisible(false);
    const overlay = scene.add.rectangle(width / 2, height / 2, width, height, 0x050b14, 0.88)
      .setDepth(100)
      .setInteractive();
    const panel = scene.add.rectangle(width / 2, height / 2, 440, 310, 0x17283d)
      .setStrokeStyle(2, 0x4c9bc8)
      .setDepth(101);
    const heading = scene.add.text(width / 2, height / 2 - 122, ja ? 'オフライン報酬' : 'OFFLINE REWARDS', {
      fontFamily: 'monospace', fontSize: '23px', color: '#e8f6ff',
      fontStyle: 'bold', letterSpacing: 2,
    }).setOrigin(0.5).setDepth(102);
    const subtitle = scene.add.text(width / 2, height / 2 - 88, ja ? '工場は稼働を続けていました' : 'YOUR FACTORY NEVER SLEEPS', {
      fontFamily: 'monospace', fontSize: '10px', color: '#91a4bd', letterSpacing: 1,
    }).setOrigin(0.5).setDepth(102);
    const elapsed = scene.add.text(width / 2, height / 2 - 42,
      `${ja ? '経過時間' : 'OFFLINE TIME'}  ${scene.formatOfflineDuration(scene.offlineElapsedSeconds)}`, {
        fontFamily: 'monospace', fontSize: '14px', color: '#c4d8ed',
      }).setOrigin(0.5).setDepth(102);
    const rate = scene.add.text(width / 2, height / 2 - 10,
      `${ja ? '生産量' : 'PRODUCTION'}  +${formatCompactNumber(scene.offlineProductionPerSecond)} / ${ja ? '秒' : 'SEC'}`, {
        fontFamily: 'monospace', fontSize: '12px', color: '#83b8d9',
      }).setOrigin(0.5).setDepth(102);
    const reward = scene.add.text(width / 2, height / 2 + 42,
      `+${formatCompactNumber(scene.offlineReward)} ${ja ? 'クリスタル' : 'CRYSTALS'}`, {
        fontFamily: 'monospace', fontSize: '25px', color: '#8bdcff', fontStyle: 'bold',
      }).setOrigin(0.5).setDepth(102);
    const button = scene.add.rectangle(width / 2, height / 2 + 112, 230, 44, 0x23577b)
      .setStrokeStyle(1, 0x78c9ed)
      .setInteractive({ useHandCursor: true })
      .setDepth(102);
    const buttonText = scene.add.text(width / 2, height / 2 + 112, ja ? '報酬を受け取る' : 'COLLECT REWARDS', {
      fontFamily: 'monospace', fontSize: '13px', color: '#ffffff', fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(103);
    button.on('pointerdown', () => {
      scene.crystals += scene.offlineReward;
      scene.stats.crystalsEarned += scene.offlineReward;
      scene.recordDailyProgress('crystalsEarned', scene.offlineReward, false);
      scene.recordDailyProgress('automaticCrystals', scene.offlineReward, false);
      leaderboardClient?.syncScore(scene.stats.crystalsEarned);
      scene.checkBadgeUnlocks();
      scene.updateCrystalEvolution();
      scene.playSound('reward');
      scene.isOfflineRewardPending = false;
      scene.offlineElapsedSeconds = 0;
      scene.offlineReward = 0;
      scene.updateResourceDisplay();
      scene.updateShopUI();
      scene.saveGameState();
      [overlay, panel, heading, subtitle, elapsed, rate, reward, button, buttonText]
        .forEach((item) => item.destroy());
      document.querySelector('#game-root')?.classList.remove('has-offline-reward');
      scene.crystal3D?.setVisible(true);
    });
  }

export function updateSaveStatus(scene) {
    if (!scene.saveStatus) return;
    const ja = scene.language === 'ja';
    scene.saveStatus.setText(!scene.saveAvailable
      ? (ja ? 'セーブデータを読み込めません' : 'SAVE UNAVAILABLE')
      : scene.saveRecovered
        ? (ja ? 'バックアップから復元しました' : 'RESTORED FROM BACKUP')
        : (ja ? 'ローカルに自動保存' : 'AUTO-SAVED LOCALLY'));
    scene.saveStatus.setColor(scene.saveAvailable ? (scene.saveRecovered ? '#e7c16c' : '#6f9aaf') : '#e7a16c');
  }


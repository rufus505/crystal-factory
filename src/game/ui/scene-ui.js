import { getUnlockedBadgeIds } from '../systems/game-rules.js';
import { formatCompactNumber } from '../../format-number.js';

export function createShopButton(scene, x, y, type, width, height) {
    const button = scene.add.rectangle(x, y, width, height, 0x18334f)
      .setStrokeStyle(2, 0x3b82b8)
      .setInteractive({ useHandCursor: true });

    const title = scene.add.text(x, y - 10, '', {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#e8f6ff',
      fontStyle: 'bold',
    }).setOrigin(0.5);

    const details = scene.add.text(x, y + 12, '', {
      fontFamily: 'monospace',
      fontSize: '9px',
      color: '#9bb8d9',
    }).setOrigin(0.5);

    button.on('pointerdown', () => scene.purchase(type));
    title.setInteractive({ useHandCursor: true }).on('pointerdown', () => scene.purchase(type));
    details.setInteractive({ useHandCursor: true }).on('pointerdown', () => scene.purchase(type));

    scene.shopButtons ??= {};
    scene.shopButtons[type] = { button, title, details };
  }

export function createCrystalEffects(scene) {
    const crystal = scene.crystalSprite;
    if (!crystal) return;
    scene.tweens.add({ targets: crystal, angle: 2, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

export function refreshLanguage(scene) {
    const ja = scene.language === 'ja';
    scene.storageHeader?.setText(ja ? 'クリスタル保管庫' : 'CRYSTAL STORAGE');
    scene.crystalsLabel?.setText(ja ? 'クリスタル' : 'CRYSTALS');
    scene.instructionsText?.setText(ja ? 'クリスタルをクリック / SPACEキーで採掘' : 'CLICK THE CRYSTAL  /  SPACE TO MINE');
    scene.updateSaveStatus();
    scene.updateCrystalEvolution();
    scene.productionText?.setText(ja ? `生産量  +${formatCompactNumber(scene.getProductionPerSecond())} 個 / 秒` : `TOTAL PRODUCTION  +${formatCompactNumber(scene.getProductionPerSecond())} CRYSTALS / SEC`);
    scene.updateShopUI();
  }

export function checkBadgeUnlocks(scene, { renderBadges, badgesPanel }) {
    if (!scene.unlockedBadges) scene.unlockedBadges = new Set();
    const ja = scene.language === 'ja';
    const unlockedBadgeIds = new Set(getUnlockedBadgeIds(scene.stats.crystalsEarned, scene.getBadges().filter((badge) => !badge.eventOnly)));
    for (const badge of scene.getBadges()) {
      if (!unlockedBadgeIds.has(badge.id) || scene.unlockedBadges.has(badge.id)) continue;
      scene.unlockedBadges.add(badge.id);
      scene.playSound('reward');
      const notice = scene.add.text(scene.scale.width / 2, 188,
        ja ? `バッジ獲得！  ${badge.nameJa}` : `BADGE UNLOCKED!  ${badge.nameEn}`, {
          fontFamily: 'monospace', fontSize: '13px', color: '#ffe49a',
          fontStyle: 'bold', stroke: '#101827', strokeThickness: 4,
          backgroundColor: '#17283d', padding: { x: 12, y: 8 },
        }).setOrigin(0.5).setDepth(20);
      scene.tweens.add({ targets: notice, y: 160, alpha: 0, delay: 1800, duration: 650,
        onComplete: () => notice.destroy() });
    }
    if (typeof renderBadges === 'function' && badgesPanel && !badgesPanel.hidden) renderBadges();
  }

export function updateCrystalEvolution(scene, Phaser) {
    const stages = scene.getCrystalStages();
    const stage = scene.getCrystalStageInfo();
    const stageIndex = stages.findIndex((item) => item.key === stage.key);
    const changed = scene.currentCrystalStage !== -1 && scene.currentCrystalStage !== stageIndex;
    const ja = scene.language === 'ja';
    if (scene.currentCrystalStage === stageIndex && scene.currentCrystalLanguage === scene.language) return;
    scene.currentCrystalStage = stageIndex;
    scene.currentCrystalLanguage = scene.language;
    scene.crystal3D?.setStage(stage.key);

    if (scene.crystalSprite && scene.crystalSprite.texture.key !== scene.getCrystalTextureKey()) {
      scene.createCrystalTexture(stage.key);
      scene.crystalSprite.setTexture(scene.getCrystalTextureKey());
    }

    const nextStage = stages[stageIndex + 1];
    const label = nextStage
      ? (ja
        ? `結晶進化 · ${stage.nameJa}  /  次: ${formatCompactNumber(nextStage.threshold)}`
        : `CRYSTAL EVOLUTION · ${stage.nameEn}  /  NEXT: ${formatCompactNumber(nextStage.threshold)}`)
      : (ja ? `結晶進化 · ${stage.nameJa}  /  MAX` : `CRYSTAL EVOLUTION · ${stage.nameEn}  /  MAX`);
    scene.evolutionText?.setText(label);

    if (changed && scene.crystalSprite) {
      scene.crystal3D?.pulse();
      scene.playSound('upgrade');
      scene.tweens.add({
        targets: scene.crystalSprite,
        scaleX: 1.04,
        scaleY: 1.04,
        duration: 180,
        yoyo: true,
        ease: 'Back.easeOut',
      });
      for (let i = 0; i < 12; i += 1) {
        const spark = scene.add.circle(scene.crystalSprite.x, scene.crystalSprite.y, Phaser.Math.Between(2, 4), 0xe8f6ff).setDepth(6);
        const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
        const distance = Phaser.Math.Between(36, 76);
        scene.tweens.add({
          targets: spark,
          x: scene.crystalSprite.x + Math.cos(angle) * distance,
          y: scene.crystalSprite.y + Math.sin(angle) * distance,
          alpha: 0,
          scale: 0.2,
          duration: 520,
          onComplete: () => spark.destroy(),
        });
      }
    }
  }


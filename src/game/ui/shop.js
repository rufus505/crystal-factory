/* Phaser shop and resource display helpers. */
import { formatCompactNumber } from '../../format-number.js';

export function updateResourceDisplay(scene) {
    scene.counter.setText(formatCompactNumber(scene.crystals));
  }

export function updateShopUI(scene) {
    const costs = scene.getCosts();
    const production = scene.getProductionPerSecond();
    const prestigeMultipliers = scene.getPrestigeMultipliers();
    const ja = scene.language === 'ja';
    const affordability = Object.keys(costs)
      .map((type) => scene.crystals >= costs[type] ? '1' : '0')
      .join('');
    const stateSignature = [
      scene.language,
      scene.autoMiners,
      scene.pickaxeLevel,
      scene.minerUpgradeLevel,
      scene.getPrestigeMultipliers().click,
      scene.getPrestigeMultipliers().production,
      costs.autoMiner,
      costs.pickaxe,
      costs.minerUpgrade,
      production,
      affordability,
    ].join('|');
    if (stateSignature === scene.lastShopUiSignature) return;
    scene.lastShopUiSignature = stateSignature;

    const configs = {
      autoMiner: {
        title: `${ja ? '自動採掘機' : 'AUTO MINER'} · ${formatCompactNumber(costs.autoMiner)}`,
        details: `${ja ? '所持' : 'OWNED'}: ${scene.autoMiners} / ${ja ? '購入後' : 'NEXT'}: +${formatCompactNumber(Math.floor((1 + scene.minerUpgradeLevel) * prestigeMultipliers.production))} ${ja ? '個/秒' : 'CRYSTALS / SEC'}`,
      },
      pickaxe: {
        title: `${ja ? 'ツルハシ強化' : 'PICKAXE UPGRADE'} · ${formatCompactNumber(costs.pickaxe)}`,
        details: `${ja ? 'クリック威力' : 'POWER'}: +${Math.floor((1 + scene.pickaxeLevel) * prestigeMultipliers.click)} / ${ja ? '次' : 'NEXT'}: +${Math.floor((2 + scene.pickaxeLevel) * prestigeMultipliers.click)} ${ja ? '個' : 'PER CLICK'}`,
      },
      minerUpgrade: {
        title: `${ja ? '採掘機強化' : 'AUTO MINER UPGRADE'} · ${formatCompactNumber(costs.minerUpgrade)}`,
        details: `${ja ? '1台あたり' : 'EACH MINER'}: +${formatCompactNumber(Math.floor((1 + scene.minerUpgradeLevel) * prestigeMultipliers.production))} / ${ja ? '強化後' : 'AFTER'}: +${formatCompactNumber(Math.floor((2 + scene.minerUpgradeLevel) * prestigeMultipliers.production))} ${ja ? '個/秒' : 'CRYSTALS / SEC'}`,
      },
    };

    for (const [type, config] of Object.entries(configs)) {
      const { button, title, details } = scene.shopButtons[type];
      const canAfford = scene.crystals >= costs[type];
      title.setText(config.title);
      details.setText(config.details);
      button.setFillStyle(canAfford ? 0x204d70 : 0x18334f);
      button.setStrokeStyle(2, canAfford ? 0x62c7ec : 0x3b82b8);
      title.setColor(canAfford ? '#ffffff' : '#c4d3e5');
    }

    scene.productionText?.setText(scene.language === 'ja' ? `生産量  +${formatCompactNumber(production)} 個 / 秒` : `TOTAL PRODUCTION  +${formatCompactNumber(production)} CRYSTALS / SEC`);
  }


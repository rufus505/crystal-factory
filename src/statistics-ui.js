export function renderStatistics({ activeScene, getPreferredLanguage, statsContent }) {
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

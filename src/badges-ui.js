import { formatCompactNumber } from './format-number.js';

export function renderBadges({ activeScene, worldChampionStatus, getPreferredLanguage, MISSION_SHOP_BADGES, badgesCount, badgesContent }) {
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
      : `${formatCompactNumber(earned)} / ${formatCompactNumber(badge.threshold)} ${ja ? '個' : 'CRYSTALS'}`;
    info.append(name, description, requirement);
    card.append(emblem, info);
    badgesContent.append(card);
  }
}

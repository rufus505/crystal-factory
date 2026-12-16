export const DAILY_MISSION_DEFINITIONS = [
  {
    id: 'manual-miner', metric: 'manualMines', target: 30, reward: 120,
    titleJa: '手動採掘に挑戦', titleEn: 'MANUAL MINER',
    descriptionJa: 'クリスタルを30回クリックして採掘する', descriptionEn: 'Mine crystals manually 30 times',
  },
  {
    id: 'crystal-collector', metric: 'crystalsEarned', target: 250, reward: 150,
    titleJa: '結晶コレクター', titleEn: 'CRYSTAL COLLECTOR',
    descriptionJa: 'クリスタルを合計250個獲得する', descriptionEn: 'Earn 250 crystals in total',
  },
  {
    id: 'factory-builder', metric: 'facilitiesBought', target: 1, reward: 150,
    titleJa: '工場を拡張', titleEn: 'FACTORY BUILDER',
    descriptionJa: '自動採掘機を1台購入する', descriptionEn: 'Purchase 1 Auto Miner',
  },
  {
    id: 'upgrade-specialist', metric: 'upgradesBought', target: 2, reward: 150,
    titleJa: '設備を強化', titleEn: 'UPGRADE SPECIALIST',
    descriptionJa: 'アップグレードを2回購入する', descriptionEn: 'Purchase 2 upgrades',
  },
  {
    id: 'automated-production', metric: 'automaticCrystals', target: 120, reward: 180,
    titleJa: '自動生産を稼働', titleEn: 'AUTOMATED PRODUCTION',
    descriptionJa: '自動採掘でクリスタルを120個生産する', descriptionEn: 'Produce 120 crystals automatically',
  },
];

export const DAILY_ALL_CLEAR_REWARD = 500;

export function getTokyoDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return values.year + '-' + values.month + '-' + values.day;
}

export function createDailyMissionState(dateKey = getTokyoDateKey()) {
  let seed = 2166136261;
  for (const char of dateKey) {
    seed ^= char.charCodeAt(0);
    seed = Math.imul(seed, 16777619);
  }
  const pool = [...DAILY_MISSION_DEFINITIONS];
  const selected = [];
  while (selected.length < 3) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    selected.push(pool.splice(seed % pool.length, 1)[0]);
  }
  return {
    dateKey,
    missions: selected.map(({ id }) => ({ id, progress: 0, claimed: false })),
    allClearClaimed: false,
  };
}

export function isValidDailyMissionState(state) {
  if (!state || typeof state !== 'object' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(state.dateKey) ||
      !Array.isArray(state.missions) || state.missions.length !== 3 ||
      typeof state.allClearClaimed !== 'boolean') return false;
  const seen = new Set();
  for (const mission of state.missions) {
    const definition = DAILY_MISSION_DEFINITIONS.find((item) => item.id === mission?.id);
    if (!definition || seen.has(mission.id) ||
        !Number.isSafeInteger(mission.progress) || mission.progress < 0 ||
        mission.progress > definition.target || typeof mission.claimed !== 'boolean') return false;
    seen.add(mission.id);
  }
  if (state.allClearClaimed && !state.missions.every((mission) => mission.claimed)) return false;
  return true;
}

export function addDailyMissionProgress(state, metric, amount) {
  if (!isValidDailyMissionState(state) || !Number.isSafeInteger(amount) || amount <= 0) return state;
  for (const mission of state.missions) {
    const definition = DAILY_MISSION_DEFINITIONS.find((item) => item.id === mission.id);
    if (definition.metric === metric && !mission.claimed) {
      mission.progress = Math.min(definition.target, mission.progress + amount);
    }
  }
  return state;
}

export function claimDailyMissionReward(state, missionId) {
  if (!isValidDailyMissionState(state)) return 0;
  const mission = state.missions.find((item) => item.id === missionId);
  if (!mission || mission.claimed) return 0;
  const definition = DAILY_MISSION_DEFINITIONS.find((item) => item.id === mission.id);
  if (mission.progress < definition.target) return 0;
  mission.claimed = true;
  return definition.reward;
}

export function claimDailyAllClearReward(state) {
  if (!isValidDailyMissionState(state) || state.allClearClaimed ||
      !state.missions.every((mission) => mission.claimed)) return 0;
  state.allClearClaimed = true;
  return DAILY_ALL_CLEAR_REWARD;
}

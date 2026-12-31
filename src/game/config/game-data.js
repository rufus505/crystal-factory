// Shared game balance and progression data. Keep save identifiers and thresholds stable.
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
  { id: 'happy-new-year-2027', eventOnly: true, threshold: 0, icon: '🎍', nameJa: 'Happy New Year', nameEn: 'HAPPY NEW YEAR', descJa: '2027年の新年イベントに参加する', descEn: 'Join the 2027 New Year event' },
  { id: 'first-harvest', threshold: 100, icon: '💠', nameJa: '初めての結晶', nameEn: 'FIRST HARVEST', descJa: '累計100個のクリスタルを集める', descEn: 'Collect 100 crystals in total' },
  { id: 'skilled-miner', threshold: 500, icon: '⛏️', nameJa: '熟練採掘者', nameEn: 'SKILLED MINER', descJa: '累計500個のクリスタルを集める', descEn: 'Collect 500 crystals in total' },
  { id: 'factory-owner', threshold: 2000, icon: '🏭', nameJa: '工場のオーナー', nameEn: 'FACTORY OWNER', descJa: '累計2,000個のクリスタルを集める', descEn: 'Collect 2,000 crystals in total' },
  { id: 'crystal-master', threshold: 10000, icon: '💎', nameJa: 'クリスタルマスター', nameEn: 'CRYSTAL MASTER', descJa: '累計10,000個のクリスタルを集める', descEn: 'Collect 10,000 crystals in total' },
  { id: 'legendary-miner', threshold: 50000, icon: '👑', nameJa: '伝説の採掘者', nameEn: 'LEGENDARY MINER', descJa: '累計50,000個のクリスタルを集める', descEn: 'Collect 50,000 crystals in total' },
];

const PRESTIGE_REQUIREMENTS = [50_000_000, 100_000_000, 250_000_000, 300_000_000];
const PRESTIGE_INCREMENT_AFTER_FOURTH = 50_000_000;
const PRESTIGE_UNLOCK_LIFETIME_CRYSTALS = 50_000;

const PRESTIGE_UPGRADE_DEFINITIONS = [
  { id: 'resonance', cost: 1, requires: [], nameJa: '共鳴核', nameEn: 'RESONANCE CORE', descJa: 'クリック威力と自動生産をそれぞれ10%強化', descEn: 'Increase click power and automatic production by 10%.', click: 0.10, production: 0.10 },
  { id: 'precision', cost: 1, requires: ['resonance'], nameJa: '精密採掘', nameEn: 'PRECISION MINING', descJa: 'クリック採掘の威力を25%強化', descEn: 'Increase manual mining power by 25%.', click: 0.25, production: 0 },
  { id: 'automation', cost: 1, requires: ['resonance'], nameJa: '自律機構', nameEn: 'AUTONOMOUS ENGINE', descJa: '自動生産量を25%強化', descEn: 'Increase automatic production by 25%.', click: 0, production: 0.25 },
  { id: 'singularity', cost: 2, requires: ['precision', 'automation'], nameJa: '特異点', nameEn: 'SINGULARITY', descJa: 'クリック威力と自動生産をさらに25%強化', descEn: 'Further increase manual mining and automatic production by 25%.', click: 0.25, production: 0.25 },
];

export { PRESTIGE_REQUIREMENTS, PRESTIGE_INCREMENT_AFTER_FOURTH, PRESTIGE_UNLOCK_LIFETIME_CRYSTALS, PRESTIGE_UPGRADE_DEFINITIONS, MISSION_SHOP_ITEMS, MISSION_SHOP_BADGES, CRYSTAL_STAGES, BADGE_DEFINITIONS };

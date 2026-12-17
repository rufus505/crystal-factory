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
  { id: 'first-harvest', threshold: 100, icon: '💠', nameJa: '初めての結晶', nameEn: 'FIRST HARVEST', descJa: '累計100個のクリスタルを集める', descEn: 'Collect 100 crystals in total' },
  { id: 'skilled-miner', threshold: 500, icon: '⛏️', nameJa: '熟練採掘者', nameEn: 'SKILLED MINER', descJa: '累計500個のクリスタルを集める', descEn: 'Collect 500 crystals in total' },
  { id: 'factory-owner', threshold: 2000, icon: '🏭', nameJa: '工場のオーナー', nameEn: 'FACTORY OWNER', descJa: '累計2,000個のクリスタルを集める', descEn: 'Collect 2,000 crystals in total' },
  { id: 'crystal-master', threshold: 10000, icon: '💎', nameJa: 'クリスタルマスター', nameEn: 'CRYSTAL MASTER', descJa: '累計10,000個のクリスタルを集める', descEn: 'Collect 10,000 crystals in total' },
  { id: 'legendary-miner', threshold: 50000, icon: '👑', nameJa: '伝説の採掘者', nameEn: 'LEGENDARY MINER', descJa: '累計50,000個のクリスタルを集める', descEn: 'Collect 50,000 crystals in total' },
];

export { MISSION_SHOP_ITEMS, MISSION_SHOP_BADGES, CRYSTAL_STAGES, BADGE_DEFINITIONS };

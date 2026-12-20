// Shared game balance and progression data. Keep save identifiers and thresholds stable.
const MISSION_SHOP_ITEMS = [
  { id: 'badge-aurora', type: 'badge', cost: 80, icon: '🌌', nameJa: 'オーロラバッジ', nameEn: 'AURORA BADGE', descJa: 'ミッションショップ限定の記念バッジ。', descEn: 'A commemorative badge exclusive to the mission shop.' },
  { id: 'badge-starlight', type: 'badge', cost: 160, icon: '🌟', nameJa: '星明かりバッジ', nameEn: 'STARLIGHT BADGE', descJa: 'ミッションショップ限定の特別バッジ。', descEn: 'A special badge exclusive to the mission shop.' },
  { id: 'badge-galaxy', type: 'badge', cost: 300, icon: '🪐', nameJa: '銀河バッジ', nameEn: 'GALAXY BADGE', descJa: 'ミッションショップの最高ランクバッジ。', descEn: 'The highest-tier mission shop badge.' },
  { id: 'boost-click', type: 'boost', boost: 'click', duration: 300000, cost: 45, icon: '⚒️', nameJa: '採掘ブースト', nameEn: 'MINING BOOST', descJa: '5分間、手動採掘の獲得量が2倍。', descEn: 'Double manual mining gains for 5 minutes.' },
  { id: 'boost-production', type: 'boost', boost: 'production', duration: 300000, cost: 65, icon: '⚙️', nameJa: '生産ブースト', nameEn: 'PRODUCTION BOOST', descJa: '5分間、自動生産量が2倍。', descEn: 'Double automatic production for 5 minutes.' },
  { id: 'avatar-blue', type: 'avatar', avatarId: 'crystal-blue', rarity: 'common', cost: 100, nameJa: '蒼い結晶', nameEn: 'AZURE CRYSTAL', descJa: '澄んだ青色に輝く基本のクリスタル。', descEn: 'A clear blue crystal with a calm glow.' },
  { id: 'avatar-cyan', type: 'avatar', avatarId: 'crystal-cyan', rarity: 'common', cost: 100, nameJa: '水晶の雫', nameEn: 'AQUA SHARD', descJa: '水のように透き通ったクリスタル。', descEn: 'A crystal as clear as flowing water.' },
  { id: 'avatar-green', type: 'avatar', avatarId: 'crystal-green', rarity: 'common', cost: 100, nameJa: '翠緑の結晶', nameEn: 'VERDANT CRYSTAL', descJa: '森の魔力を宿した緑の結晶。', descEn: 'A green crystal infused with forest energy.' },
  { id: 'avatar-violet', type: 'avatar', avatarId: 'crystal-violet', rarity: 'rare', cost: 300, nameJa: '紫紺の結晶', nameEn: 'VIOLET CRYSTAL', descJa: '深い紫色に輝く希少な結晶。', descEn: 'A rare crystal glowing deep violet.' },
  { id: 'avatar-rose', type: 'avatar', avatarId: 'crystal-rose', rarity: 'rare', cost: 300, nameJa: '紅玉の結晶', nameEn: 'ROSE CRYSTAL', descJa: '鮮やかな紅色をまとった結晶。', descEn: 'A vivid crystal with a rosy red glow.' },
  { id: 'avatar-amber', type: 'avatar', avatarId: 'crystal-amber', rarity: 'rare', cost: 300, nameJa: '琥珀の結晶', nameEn: 'AMBER CRYSTAL', descJa: '温かな琥珀色の光を放つ結晶。', descEn: 'A crystal radiating warm amber light.' },
  { id: 'avatar-magenta', type: 'avatar', avatarId: 'crystal-magenta', rarity: 'epic', cost: 700, nameJa: '幻紫の結晶', nameEn: 'ARCANE CRYSTAL', descJa: '魔力が渦巻く幻想的な結晶。', descEn: 'A mystical crystal swirling with arcane energy.' },
  { id: 'avatar-ice', type: 'avatar', avatarId: 'crystal-ice', rarity: 'epic', cost: 700, nameJa: '氷晶の結晶', nameEn: 'GLACIAL CRYSTAL', descJa: '凍てつく輝きを秘めた結晶。', descEn: 'A crystal holding a glacial brilliance.' },
  { id: 'avatar-shadow', type: 'avatar', avatarId: 'crystal-shadow', rarity: 'epic', cost: 700, nameJa: '影晶の結晶', nameEn: 'SHADOW CRYSTAL', descJa: '暗闇の中で静かに輝く結晶。', descEn: 'A crystal glowing quietly in the dark.' },
  { id: 'avatar-solar', type: 'avatar', avatarId: 'crystal-solar', rarity: 'legendary', cost: 1500, nameJa: '太陽の結晶', nameEn: 'SOLAR CRYSTAL', descJa: '太陽のような黄金の輝きを放つ伝説級。', descEn: 'A legendary crystal shining like the sun.' },
  { id: 'avatar-cosmic', type: 'avatar', avatarId: 'crystal-cosmic', rarity: 'legendary', cost: 1500, nameJa: '星界の結晶', nameEn: 'CELESTIAL CRYSTAL', descJa: '星々の力を宿した伝説級の結晶。', descEn: 'A legendary crystal carrying the power of stars.' },
  { id: 'avatar-abyss', type: 'avatar', avatarId: 'crystal-abyss', rarity: 'legendary', cost: 1500, nameJa: '深淵の結晶', nameEn: 'ABYSSAL CRYSTAL', descJa: '深淵の底で生まれた謎めいた結晶。', descEn: 'A mysterious crystal born in the abyss.' },
  { id: 'avatar-blue', type: 'avatar', avatarId: 'crystal-blue', rarity: 'common', cost: 100, nameJa: '蒼い結晶', nameEn: 'AZURE CRYSTAL', descJa: '澄んだ青色に輝く基本のクリスタル。', descEn: 'A clear blue crystal with a calm glow.' },
  { id: 'avatar-cyan', type: 'avatar', avatarId: 'crystal-cyan', rarity: 'common', cost: 100, nameJa: '水晶の雫', nameEn: 'AQUA SHARD', descJa: '水のように透き通ったクリスタル。', descEn: 'A crystal as clear as flowing water.' },
  { id: 'avatar-green', type: 'avatar', avatarId: 'crystal-green', rarity: 'common', cost: 100, nameJa: '翠緑の結晶', nameEn: 'VERDANT CRYSTAL', descJa: '森の魔力を宿した緑の結晶。', descEn: 'A green crystal infused with forest energy.' },
  { id: 'avatar-violet', type: 'avatar', avatarId: 'crystal-violet', rarity: 'rare', cost: 300, nameJa: '紫紺の結晶', nameEn: 'VIOLET CRYSTAL', descJa: '深い紫色に輝く希少な結晶。', descEn: 'A rare crystal glowing deep violet.' },
  { id: 'avatar-rose', type: 'avatar', avatarId: 'crystal-rose', rarity: 'rare', cost: 300, nameJa: '紅玉の結晶', nameEn: 'ROSE CRYSTAL', descJa: '鮮やかな紅色をまとった結晶。', descEn: 'A vivid crystal with a rosy red glow.' },
  { id: 'avatar-amber', type: 'avatar', avatarId: 'crystal-amber', rarity: 'rare', cost: 300, nameJa: '琥珀の結晶', nameEn: 'AMBER CRYSTAL', descJa: '温かな琥珀色の光を放つ結晶。', descEn: 'A crystal radiating warm amber light.' },
  { id: 'avatar-magenta', type: 'avatar', avatarId: 'crystal-magenta', rarity: 'epic', cost: 700, nameJa: '幻紫の結晶', nameEn: 'ARCANE CRYSTAL', descJa: '魔力が渦巻く幻想的な結晶。', descEn: 'A mystical crystal swirling with arcane energy.' },
  { id: 'avatar-ice', type: 'avatar', avatarId: 'crystal-ice', rarity: 'epic', cost: 700, nameJa: '氷晶の結晶', nameEn: 'GLACIAL CRYSTAL', descJa: '凍てつく輝きを秘めた結晶。', descEn: 'A crystal holding a glacial brilliance.' },
  { id: 'avatar-shadow', type: 'avatar', avatarId: 'crystal-shadow', rarity: 'epic', cost: 700, nameJa: '影晶の結晶', nameEn: 'SHADOW CRYSTAL', descJa: '暗闇の中で静かに輝く結晶。', descEn: 'A crystal glowing quietly in the dark.' },
  { id: 'avatar-solar', type: 'avatar', avatarId: 'crystal-solar', rarity: 'legendary', cost: 1500, nameJa: '太陽の結晶', nameEn: 'SOLAR CRYSTAL', descJa: '太陽のような黄金の輝きを放つ伝説級。', descEn: 'A legendary crystal shining like the sun.' },
  { id: 'avatar-cosmic', type: 'avatar', avatarId: 'crystal-cosmic', rarity: 'legendary', cost: 1500, nameJa: '星界の結晶', nameEn: 'CELESTIAL CRYSTAL', descJa: '星々の力を宿した伝説級の結晶。', descEn: 'A legendary crystal carrying the power of stars.' },
  { id: 'avatar-abyss', type: 'avatar', avatarId: 'crystal-abyss', rarity: 'legendary', cost: 1500, nameJa: '深淵の結晶', nameEn: 'ABYSSAL CRYSTAL', descJa: '深淵の底で生まれた謎めいた結晶。', descEn: 'A mysterious crystal born in the abyss.' },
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

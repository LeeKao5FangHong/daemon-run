import { CharacterError } from './errors';
import { RAINBOW_COLOR } from '@/components/mascotLook';
import type { CharacterApi, ShopApi } from './api';
import type {
  AccessoryEntry,
  CharacterLook,
  ColorEntry,
  PurchaseItemInput,
  SaveLookInput,
  UnlockRule,
  Wallet,
} from './types';
import { DAILY_REWARD_COINS, EGGS_PER_GEM } from './types';
import { APP_STORE_PRODUCTS } from '@/types/api/character';

// 範例資料：只給測試用（src/test/setup.ts 預設把 characterApi、shopApi 換成這裡），存在記憶體。
// 目錄照 coins.md「道具取得方式與價格」，與 migration 20261223030000_create_character_system.sql 相同
const unlock = (metric: UnlockRule['metric'], threshold: number): UnlockRule => ({
  metric,
  threshold,
});

// 2026 聖誕活動期間（coins.md「活動款」）
const CHRISTMAS_2026 = { eventStart: '2026-12-01', eventEnd: '2027-01-31' } as const;

type AccessorySeed = Omit<
  AccessoryEntry,
  'isOwned' | 'progress' | 'eventStart' | 'eventEnd' | 'isEventActive'
> &
  Partial<Pick<AccessoryEntry, 'eventStart' | 'eventEnd'>>;
const ACCESSORIES: AccessorySeed[] = [
  {
    id: 'cap',
    name: '棒球帽',
    category: 'hat',
    acquire: 'basic',
    price: 90,
    unlockRule: null,
    sortOrder: 1,
  },
  {
    id: 'headband',
    name: '運動頭帶',
    category: 'hat',
    acquire: 'basic',
    price: 60,
    unlockRule: null,
    sortOrder: 2,
  },
  {
    id: 'beanie',
    name: '毛帽',
    category: 'hat',
    acquire: 'goal',
    price: 150,
    unlockRule: unlock('winter_activity_count', 5),
    sortOrder: 3,
  },
  {
    id: 'straw-hat',
    name: '太陽帽',
    category: 'hat',
    acquire: 'goal',
    price: 200,
    unlockRule: unlock('summer_activity_count', 10),
    sortOrder: 4,
  },
  {
    id: 'crown',
    name: '皇冠',
    category: 'hat',
    acquire: 'goal',
    price: 500,
    unlockRule: unlock('badge_count', 15),
    sortOrder: 5,
  },
  {
    id: 'sprout',
    name: '小草',
    category: 'hat',
    acquire: 'basic',
    price: 60,
    unlockRule: null,
    sortOrder: 6,
  },
  {
    id: 'flower',
    name: '四花瓣',
    category: 'hat',
    acquire: 'basic',
    price: 90,
    unlockRule: null,
    sortOrder: 7,
  },
  {
    id: 'flower-five',
    name: '五花瓣',
    category: 'hat',
    acquire: 'goal',
    price: 200,
    unlockRule: unlock('walk_count', 20),
    sortOrder: 8,
  },
  {
    id: 'round-glasses',
    name: '圓框眼鏡',
    category: 'face',
    acquire: 'basic',
    price: 90,
    unlockRule: null,
    sortOrder: 1,
  },
  {
    id: 'sunglasses',
    name: '墨鏡',
    category: 'face',
    acquire: 'basic',
    price: 120,
    unlockRule: null,
    sortOrder: 2,
  },
  {
    id: 'sport-glasses',
    name: '運動眼鏡',
    category: 'face',
    acquire: 'goal',
    price: 200,
    unlockRule: unlock('run_count', 10),
    sortOrder: 3,
  },
  {
    id: 'heart-glasses',
    name: '愛心眼鏡',
    category: 'face',
    acquire: 'goal',
    price: 200,
    unlockRule: unlock('week_streak', 4),
    sortOrder: 4,
  },
  {
    id: 'medal',
    name: '勳章',
    category: 'accessory',
    acquire: 'goal',
    price: 150,
    unlockRule: unlock('goal_met_count', 7),
    sortOrder: 1,
  },
  {
    id: 'scarf',
    name: '圍巾',
    category: 'accessory',
    acquire: 'goal',
    price: 150,
    unlockRule: unlock('night_activity_count', 5),
    sortOrder: 2,
  },
  {
    id: 'earmuffs',
    name: '耳罩',
    category: 'accessory',
    acquire: 'goal',
    price: 300,
    unlockRule: unlock('activity_count', 50),
    sortOrder: 3,
  },
  {
    id: 'rubber-duck',
    name: '洗澡小鴨',
    category: 'hat',
    acquire: 'basic',
    price: 90,
    unlockRule: null,
    sortOrder: 9,
  },
  {
    id: 'fried-egg',
    name: '煎蛋',
    category: 'hat',
    acquire: 'goal',
    price: 200,
    unlockRule: unlock('coin_earned_total', 500),
    sortOrder: 10,
  },
  {
    id: 'santa-hat',
    name: '聖誕帽',
    category: 'hat',
    acquire: 'event',
    price: 150,
    unlockRule: unlock('event_activity_count', 5),
    ...CHRISTMAS_2026,
    sortOrder: 11,
  },
  {
    id: 'swirl-glasses',
    name: '圈圈眼鏡',
    category: 'face',
    acquire: 'basic',
    price: 60,
    unlockRule: null,
    sortOrder: 5,
  },
  {
    id: 'red-nose',
    name: '紅鼻子',
    category: 'special',
    acquire: 'goal',
    price: 200,
    unlockRule: unlock('winter_activity_count', 15),
    sortOrder: 1,
  },
  {
    id: 'reindeer-antlers',
    name: '馴鹿角',
    category: 'accessory',
    acquire: 'event',
    price: 200,
    unlockRule: unlock('event_activity_count', 10),
    ...CHRISTMAS_2026,
    sortOrder: 4,
  },
  {
    id: 'red-stripe-socks',
    name: '白底紅條紋襪子',
    category: 'sock',
    acquire: 'basic',
    price: 60,
    unlockRule: null,
    sortOrder: 1,
  },
  {
    id: 'christmas-socks',
    name: '聖誕襪',
    category: 'sock',
    acquire: 'event',
    price: 250,
    unlockRule: unlock('event_goal_met_count', 10),
    ...CHRISTMAS_2026,
    sortOrder: 2,
  },
];

type ColorSeed = Omit<ColorEntry, 'isOwned' | 'progress'>;
const COLORS: ColorSeed[] = [
  {
    id: 'default',
    name: '草綠',
    hex: '#D4F4B0',
    acquire: 'default',
    price: null,
    unlockRule: null,
    sortOrder: 1,
  },
  {
    id: 'sky',
    name: '天空藍',
    hex: '#BFE3FC',
    acquire: 'goal',
    price: 300,
    unlockRule: unlock('activity_count', 10),
    sortOrder: 2,
  },
  {
    id: 'peach',
    name: '蜜桃粉',
    hex: '#FFD1DC',
    acquire: 'goal',
    price: 300,
    unlockRule: unlock('goal_met_count', 14),
    sortOrder: 3,
  },
  {
    id: 'sun',
    name: '陽光黃',
    hex: '#FFEFA3',
    acquire: 'goal',
    price: 300,
    unlockRule: unlock('badge_count', 10),
    sortOrder: 4,
  },
  {
    id: 'lavender',
    name: '薰衣草',
    hex: '#E3D6F8',
    acquire: 'goal',
    price: 300,
    unlockRule: unlock('night_activity_count', 10),
    sortOrder: 5,
  },
  {
    id: 'rainbow',
    name: '彩虹',
    hex: RAINBOW_COLOR,
    acquire: 'goal',
    price: 800,
    unlockRule: unlock('goal_streak_days', 30),
    sortOrder: 6,
  },
];

type SampleState = {
  look: CharacterLook;
  ownedColorIds: string[];
  ownedAccessoryIds: string[];
  wallet: Wallet;
  // 處理過的請求識別碼：重送同一個請求不重複扣款（NFR-SHOP-02）
  requestIds: string[];
};

// 墨鏡與「陽光黃」是展示用：AC-SHOP-03 需要一件已擁有的物品
const initialState = (): SampleState => ({
  look: {
    colorId: 'default',
    faceId: null,
    hatId: null,
    accessoryId: null,
    sockId: null,
    specialId: null,
    updatedAt: 0,
  },
  ownedColorIds: ['sun'],
  ownedAccessoryIds: ['sunglasses'],
  wallet: { coinBalance: 1280, gemBalance: 12 },
  requestIds: [],
});

let state: SampleState = initialState();

// 測試用：回到新使用者的狀態
export function resetSampleCharacter(next?: Partial<SampleState>) {
  state = { ...initialState(), ...next };
}

// 目標款的進度：沒列出的條件是 0
const SAMPLE_PROGRESS: Partial<Record<UnlockRule['metric'], number>> = {
  winter_activity_count: 2,
  badge_count: 12,
  activity_count: 7,
};
const progressOf = (rule: UnlockRule | null) => (rule ? (SAMPLE_PROGRESS[rule.metric] ?? 0) : null);

const accessoryEntries = (): AccessoryEntry[] =>
  ACCESSORIES.map((item) => ({
    ...item,
    eventStart: item.eventStart ?? null,
    eventEnd: item.eventEnd ?? null,
    isEventActive: item.acquire === 'event',
    progress: progressOf(item.unlockRule),
    isOwned: state.ownedAccessoryIds.includes(item.id),
  }));

// 預設色每個人都有
const colorEntries = (): ColorEntry[] =>
  COLORS.map((color) => ({
    ...color,
    progress: progressOf(color.unlockRule),
    isOwned: color.acquire === 'default' || state.ownedColorIds.includes(color.id),
  }));

const copy = <T>(value: T): T => structuredClone(value);

export const sampleCharacterApi: CharacterApi = {
  getLook: () => Promise.resolve(copy(state.look)),

  saveLook(input: SaveLookInput) {
    // 後端的驗證：顏色與配件都要已擁有、類別相符（FR-CHAR-14）
    const accessories = accessoryEntries();
    const isWearable = (id: string | null, category: string) =>
      id === null ||
      accessories.some((item) => item.id === id && item.category === category && item.isOwned);
    const color = colorEntries().find((entry) => entry.id === input.colorId);
    if (
      !color?.isOwned ||
      !isWearable(input.faceId, 'face') ||
      !isWearable(input.hatId, 'hat') ||
      !isWearable(input.accessoryId, 'accessory') ||
      !isWearable(input.sockId, 'sock') ||
      !isWearable(input.specialId, 'special')
    ) {
      return Promise.reject(new CharacterError('not_owned'));
    }
    state = { ...state, look: { ...input, updatedAt: Date.now() } };
    return Promise.resolve(copy(state.look));
  },

  getColors: () => Promise.resolve(copy(colorEntries())),
  getAccessories: () => Promise.resolve(copy(accessoryEntries())),
};

export const sampleShopApi: ShopApi = {
  getWallet: () => Promise.resolve(copy(state.wallet)),

  // 範例不發運動獎勵；首頁視窗領過的每日獎勵（claimDailyReward）當成那天的目標獎勵
  getCoinGrants: (day) =>
    Promise.resolve(
      state.requestIds.includes(`daily:${day}`)
        ? [{ type: 'daily_goal', amount: DAILY_REWARD_COINS }]
        : [],
    ),

  purchaseItem({ itemKind, itemId, requestId }: PurchaseItemInput) {
    // 同一個請求重送：回上次的結果，不再扣款
    if (state.requestIds.includes(requestId)) {
      return Promise.resolve({ wallet: copy(state.wallet), itemKind, itemId });
    }
    const item = (itemKind === 'color' ? colorEntries() : accessoryEntries()).find(
      (entry) => entry.id === itemId,
    );
    if (!item || item.price === null) return Promise.reject(new CharacterError('not_found'));
    if (item.isOwned) return Promise.reject(new CharacterError('already_owned'));
    if (state.wallet.coinBalance < item.price) {
      return Promise.reject(new CharacterError('insufficient_funds'));
    }
    const owned = itemKind === 'color' ? 'ownedColorIds' : 'ownedAccessoryIds';
    state = {
      ...state,
      wallet: { ...state.wallet, coinBalance: state.wallet.coinBalance - item.price },
      [owned]: [...state[owned], itemId],
      requestIds: [...state.requestIds, requestId],
    };
    return Promise.resolve({ wallet: copy(state.wallet), itemKind, itemId });
  },

  claimDailyReward(day) {
    const requestId = `daily:${day}`;
    const isGranted = !state.requestIds.includes(requestId);
    if (isGranted) {
      state = {
        ...state,
        wallet: { ...state.wallet, coinBalance: state.wallet.coinBalance + DAILY_REWARD_COINS },
        requestIds: [...state.requestIds, requestId],
      };
    }
    return Promise.resolve({ wallet: copy(state.wallet), isGranted });
  },

  exchangeGems({ gems, requestId }) {
    if (!state.requestIds.includes(requestId)) {
      if (!Number.isInteger(gems) || gems < 1 || gems > state.wallet.gemBalance) {
        return Promise.reject(new CharacterError('insufficient_funds'));
      }
      state = {
        ...state,
        wallet: {
          coinBalance: state.wallet.coinBalance + gems * EGGS_PER_GEM,
          gemBalance: state.wallet.gemBalance - gems,
        },
        requestIds: [...state.requestIds, requestId],
      };
    }
    return Promise.resolve({ wallet: copy(state.wallet) });
  },

  grantTestOutfit() {
    const accessory = accessoryEntries().filter((item) => !item.isOwned);
    const color = colorEntries().filter((item) => !item.isOwned);
    const candidates = [
      ...accessory.map((item) => ({ kind: 'accessory' as const, id: item.id, name: item.name })),
      ...color.map((item) => ({ kind: 'color' as const, id: item.id, name: item.name })),
    ];
    if (candidates.length === 0) return Promise.resolve(null);
    const picked = candidates[Math.floor(Math.random() * candidates.length)]!;
    state =
      picked.kind === 'accessory'
        ? { ...state, ownedAccessoryIds: [...state.ownedAccessoryIds, picked.id] }
        : { ...state, ownedColorIds: [...state.ownedColorIds, picked.id] };
    return Promise.resolve(picked);
  },
  clearTestOutfits() {
    state = {
      ...state,
      ownedColorIds: [],
      ownedAccessoryIds: [],
      look: initialState().look,
    };
    return Promise.resolve();
  },
  resetTodayCoinGrants() {
    state = { ...state, requestIds: state.requestIds.filter((id) => !id.startsWith('daily:')) };
    return Promise.resolve();
  },

  // App 內購買：範例版只接受測試商店，憑證去重的做法同後端
  redeemAppStorePurchase({ store, productId, purchaseToken }) {
    const gems = (APP_STORE_PRODUCTS as Record<string, number>)[productId];
    if (store !== 'test' || gems === undefined) {
      return Promise.reject(new CharacterError('not_found'));
    }
    const key = `app-store:${purchaseToken}`;
    const isCredited = !state.requestIds.includes(key);
    if (isCredited) {
      state = {
        ...state,
        wallet: { ...state.wallet, gemBalance: state.wallet.gemBalance + gems },
        requestIds: [...state.requestIds, key],
      };
    }
    return Promise.resolve({ wallet: copy(state.wallet), gems, isCredited });
  },

  buyGems({ gems, requestId }) {
    if (!state.requestIds.includes(requestId)) {
      state = {
        ...state,
        wallet: { ...state.wallet, gemBalance: state.wallet.gemBalance + gems },
        requestIds: [...state.requestIds, requestId],
      };
    }
    return Promise.resolve({ wallet: copy(state.wallet) });
  },
};

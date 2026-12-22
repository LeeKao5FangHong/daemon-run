import { CharacterError } from './errors';
import { RAINBOW_COLOR } from '@/components/mascotLook';
import { resetNewOutfits } from './newOutfitStore';
import type { CharacterApi, ShopApi } from './api';
import type {
  AccessoryEntry,
  CharacterLook,
  ColorEntry,
  PurchaseItemInput,
  SaveLookInput,
  UnlockProgress,
  UnlockRule,
  Wallet,
} from './types';
import { DAILY_REWARD_COINS, EGGS_PER_GEM, WEEKLY_REWARD_COINS } from './types';

// 範例資料：後端（#142）完成前，造型、擁有與餘額按帳號存在這台裝置的 localStorage（換裝置不會帶過去）。
// 價格、解鎖條件與進度都是設計階段的暫定值（docs/specs/07-character/README.md「初始物品」），不是正式規則
type AccessorySeed = Omit<AccessoryEntry, 'isOwned' | 'progress'> & { current: number | null };

const unlock = (metric: UnlockRule['metric'], threshold: number): UnlockRule => ({
  metric,
  threshold,
});

const ACCESSORIES: AccessorySeed[] = [
  {
    id: 'cap',
    name: '棒球帽',
    category: 'hat',
    acquire: 'purchase',
    priceCurrency: 'coin',
    price: 300,
    unlockRule: null,
    sortOrder: 1,
    current: null,
  },
  {
    id: 'headband',
    name: '運動頭帶',
    category: 'hat',
    acquire: 'purchase',
    priceCurrency: 'gem',
    price: 5,
    unlockRule: null,
    sortOrder: 2,
    current: null,
  },
  {
    id: 'beanie',
    name: '毛帽',
    category: 'hat',
    acquire: 'unlock',
    priceCurrency: null,
    price: null,
    unlockRule: unlock('winter_activity_count', 5),
    sortOrder: 3,
    current: 2,
  },
  {
    id: 'straw-hat',
    name: '太陽帽',
    category: 'hat',
    acquire: 'unlock',
    priceCurrency: null,
    price: null,
    unlockRule: unlock('summer_activity_count', 10),
    sortOrder: 4,
    current: 4,
  },
  {
    id: 'crown',
    name: '皇冠',
    category: 'hat',
    acquire: 'unlock',
    priceCurrency: null,
    price: null,
    unlockRule: unlock('badge_count', 20),
    sortOrder: 5,
    current: 12,
  },
  {
    id: 'round-glasses',
    name: '圓框眼鏡',
    category: 'face',
    acquire: 'purchase',
    priceCurrency: 'coin',
    price: 450,
    unlockRule: null,
    sortOrder: 1,
    current: null,
  },
  {
    id: 'sunglasses',
    name: '墨鏡',
    category: 'face',
    acquire: 'purchase',
    priceCurrency: 'coin',
    price: 600,
    unlockRule: null,
    sortOrder: 2,
    current: null,
  },
  {
    id: 'sport-glasses',
    name: '運動眼鏡',
    category: 'face',
    acquire: 'unlock',
    priceCurrency: null,
    price: null,
    unlockRule: unlock('tbd', 0),
    sortOrder: 3,
    current: null,
  },
  {
    id: 'heart-glasses',
    name: '愛心眼鏡',
    category: 'face',
    acquire: 'unlock',
    priceCurrency: null,
    price: null,
    unlockRule: unlock('tbd', 0),
    sortOrder: 4,
    current: null,
  },
  {
    id: 'sprout',
    name: '小草',
    category: 'hat',
    acquire: 'purchase',
    priceCurrency: 'gem',
    price: 3,
    unlockRule: null,
    sortOrder: 6,
    current: null,
  },
  {
    id: 'flower',
    name: '四花瓣',
    category: 'hat',
    acquire: 'unlock',
    priceCurrency: null,
    price: null,
    unlockRule: unlock('walk_count', 20),
    sortOrder: 7,
    current: 8,
  },
  {
    id: 'flower-five',
    name: '五花瓣',
    category: 'hat',
    acquire: 'unlock',
    priceCurrency: null,
    price: null,
    unlockRule: unlock('walk_count', 20),
    sortOrder: 8,
    current: 8,
  },
  {
    id: 'medal',
    name: '勳章',
    category: 'accessory',
    acquire: 'unlock',
    priceCurrency: null,
    price: null,
    unlockRule: unlock('goal_met_count', 7),
    sortOrder: 3,
    current: 3,
  },
  {
    id: 'scarf',
    name: '圍巾',
    category: 'accessory',
    acquire: 'unlock',
    priceCurrency: null,
    price: null,
    unlockRule: unlock('night_activity_count', 5),
    sortOrder: 4,
    current: 1,
  },
  {
    id: 'earmuffs',
    name: '耳罩',
    category: 'accessory',
    acquire: 'unlock',
    priceCurrency: null,
    price: null,
    unlockRule: unlock('activity_count', 50),
    sortOrder: 5,
    current: 23,
  },
];

// 預設色是目前的吉祥物顏色；其他是特殊顏色，只能靠成就解鎖。顏色清單與成就都是暫定
type ColorSeed = Omit<ColorEntry, 'isOwned' | 'progress'> & { current: number | null };
const COLORS: ColorSeed[] = [
  {
    id: 'default',
    name: '草綠',
    hex: '#D4F4B0',
    acquire: 'default',
    unlockRule: null,
    sortOrder: 1,
    current: null,
  },
  {
    id: 'sky',
    name: '天空藍',
    hex: '#BFE3FC',
    acquire: 'unlock',
    unlockRule: unlock('activity_count', 10),
    sortOrder: 2,
    current: 4,
  },
  {
    id: 'peach',
    name: '蜜桃粉',
    hex: '#FFD1DC',
    acquire: 'unlock',
    unlockRule: unlock('goal_met_count', 14),
    sortOrder: 3,
    current: 3,
  },
  {
    id: 'sun',
    name: '陽光黃',
    hex: '#FFEFA3',
    acquire: 'unlock',
    unlockRule: unlock('badge_count', 10),
    sortOrder: 4,
    current: 12,
  },
  {
    id: 'lavender',
    name: '薰衣草',
    hex: '#E3D6F8',
    acquire: 'unlock',
    unlockRule: unlock('night_activity_count', 10),
    sortOrder: 5,
    current: 1,
  },
  {
    id: 'rainbow',
    name: '彩虹',
    hex: RAINBOW_COLOR,
    acquire: 'unlock',
    unlockRule: unlock('goal_streak_days', 30),
    sortOrder: 6,
    current: 3,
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

const STORAGE_KEY = 'daemon-run:character-sample:v1';

// 墨鏡與「陽光黃」是展示用：AC-SHOP-03 需要一件已擁有的物品
const initialState = (): SampleState => ({
  look: { colorId: 'default', faceId: null, hatId: null, accessoryId: null, updatedAt: 0 },
  ownedColorIds: ['default', 'sun'],
  ownedAccessoryIds: ['sunglasses'],
  wallet: { coinBalance: 1280, gemBalance: 12 },
  requestIds: [],
});

let ownerId: string | undefined;
const storageKey = () => (ownerId ? `${STORAGE_KEY}:${ownerId}` : STORAGE_KEY);
let state: SampleState = load();

// 切換成這個帳號的資料；後端接上後由登入憑證決定，這支就不需要了
export function setSampleOwner(userId: string | undefined) {
  if (userId === ownerId) return;
  ownerId = userId;
  try {
    // 分帳號之前存的資料，交給第一個登入的帳號
    const legacy = localStorage.getItem(STORAGE_KEY);
    if (userId && legacy && !localStorage.getItem(storageKey())) {
      localStorage.setItem(storageKey(), legacy);
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // 讀寫不到就用預設
  }
  state = load();
  resetNewOutfits();
}

function load(): SampleState {
  try {
    const saved = localStorage.getItem(storageKey());
    if (saved) return { ...initialState(), ...(JSON.parse(saved) as Partial<SampleState>) };
  } catch {
    // 讀不到（隱私模式、壞掉的內容）就從預設開始
  }
  return initialState();
}

function persist() {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(state));
  } catch {
    // 無法寫入時只在這次開啟期間有效
  }
}

// 測試與開發用：回到新使用者的狀態
export function resetSampleCharacter(next?: Partial<SampleState>) {
  state = { ...initialState(), ...next };
  persist();
}

// 開發用（首頁「測試」鈕）：從還沒擁有的服裝與顏色裡隨機送一件，回傳 id、名稱與種類；全部都有了回 null
export function grantSampleOutfit():
  | { id: string; name: string; kind: 'accessory' }
  | { id: string; name: string; kind: 'color'; hex: string }
  | null {
  const pool = [
    ...accessoryEntries()
      .filter((item) => !item.isOwned)
      .map((item) => ({ kind: 'accessory' as const, id: item.id, name: item.name })),
    ...colorEntries()
      .filter((color) => !color.isOwned)
      .map((color) => ({ kind: 'color' as const, id: color.id, name: color.name, hex: color.hex })),
  ];
  if (pool.length === 0) return null;
  const next = pool[Math.floor(Math.random() * pool.length)];
  state =
    next.kind === 'color'
      ? { ...state, ownedColorIds: [...state.ownedColorIds, next.id] }
      : { ...state, ownedAccessoryIds: [...state.ownedAccessoryIds, next.id] };
  persist();
  return next;
}

// 開發用（首頁「測試」鈕）：清掉今日每日獎勵的領取紀錄，達標回首頁時可以再領一次（餘額不動）
export function clearSampleDailyReward(day: string) {
  state = { ...state, requestIds: state.requestIds.filter((id) => id !== `daily:${day}`) };
  persist();
}

// 開發用（首頁「測試」鈕）：清掉所有已擁有的配件與顏色，造型回到預設；錢包不動
export function clearSampleOwned() {
  state = {
    ...state,
    ownedColorIds: [],
    ownedAccessoryIds: [],
    look: {
      colorId: 'default',
      faceId: null,
      hatId: null,
      accessoryId: null,
      updatedAt: Date.now(),
    },
  };
  persist();
}

const progressOf = (current: number | null, rule: UnlockRule | null): UnlockProgress | null =>
  current === null || rule === null || rule.metric === 'tbd'
    ? null
    : { current, target: rule.threshold };

const accessoryEntries = (): AccessoryEntry[] =>
  ACCESSORIES.map(({ current, ...item }) => ({
    ...item,
    isOwned: state.ownedAccessoryIds.includes(item.id),
    progress: progressOf(current, item.unlockRule),
  }));

const colorEntries = (): ColorEntry[] =>
  COLORS.map(({ current, ...color }) => ({
    ...color,
    isOwned: color.acquire === 'default' || state.ownedColorIds.includes(color.id),
    progress: progressOf(current, color.unlockRule),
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
      !isWearable(input.accessoryId, 'accessory')
    ) {
      return Promise.reject(new CharacterError('not_owned'));
    }
    state = { ...state, look: { ...input, updatedAt: Date.now() } };
    persist();
    return Promise.resolve(copy(state.look));
  },

  getColors: () => Promise.resolve(copy(colorEntries())),
  getAccessories: () => Promise.resolve(copy(accessoryEntries())),
};

export const sampleShopApi: ShopApi = {
  getWallet: () => Promise.resolve(copy(state.wallet)),

  purchaseItem({ accessoryId, requestId }: PurchaseItemInput) {
    // 同一個請求重送：回上次的結果，不再扣款
    if (state.requestIds.includes(requestId)) {
      return Promise.resolve({ wallet: copy(state.wallet), accessoryId });
    }
    const item = accessoryEntries().find((entry) => entry.id === accessoryId);
    if (!item) return Promise.reject(new CharacterError('not_found'));
    if (item.isOwned) return Promise.reject(new CharacterError('already_owned'));
    if (item.acquire !== 'purchase' || item.price === null || item.priceCurrency === null) {
      return Promise.reject(new CharacterError('not_purchasable'));
    }
    const key = item.priceCurrency === 'coin' ? 'coinBalance' : 'gemBalance';
    if (state.wallet[key] < item.price) {
      return Promise.reject(new CharacterError('insufficient_funds'));
    }
    state = {
      ...state,
      wallet: { ...state.wallet, [key]: state.wallet[key] - item.price },
      ownedAccessoryIds: [...state.ownedAccessoryIds, accessoryId],
      requestIds: [...state.requestIds, requestId],
    };
    persist();
    return Promise.resolve({ wallet: copy(state.wallet), accessoryId });
  },

  claimWeeklyReward(weekStart) {
    const requestId = `weekly:${weekStart}`;
    const isGranted = !state.requestIds.includes(requestId);
    if (isGranted) {
      state = {
        ...state,
        wallet: { ...state.wallet, coinBalance: state.wallet.coinBalance + WEEKLY_REWARD_COINS },
        requestIds: [...state.requestIds, requestId],
      };
      persist();
    }
    return Promise.resolve({ wallet: copy(state.wallet), isGranted });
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
      persist();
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
      persist();
    }
    return Promise.resolve({ wallet: copy(state.wallet) });
  },

  buyGems({ gems, requestId }) {
    if (!state.requestIds.includes(requestId)) {
      state = {
        ...state,
        wallet: { ...state.wallet, gemBalance: state.wallet.gemBalance + gems },
        requestIds: [...state.requestIds, requestId],
      };
      persist();
    }
    return Promise.resolve({ wallet: copy(state.wallet) });
  },
};

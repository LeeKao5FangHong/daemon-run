// 角色系統（#142）：造型、顏色與配件目錄、錢包、荷包蛋發放紀錄、購買。
// 讀取用使用者 token（RLS 只看得到本人的擁有、造型與錢包）；寫入呼叫資料庫函式（只給 service role），
// 擁有、類別、價格與餘額都在資料庫判定（FR-CHAR-14、NFR-SHOP-03）。
import type { SupabaseClient } from '@supabase/supabase-js';

import { EndpointError } from '../../_shared/errors.ts';
import {
  unlockRuleSchema,
  type AccessoryCategory,
  type AccessoryListResponse,
  type CharacterLookResponse,
  type CoinGrantItem,
  type CoinGrantListResponse,
  type ExchangeRequest,
  type ExchangeResponse,
  type ColorListResponse,
  type PurchaseRequest,
  type PurchaseResponse,
  type SaveLookRequest,
  type UnlockMetric,
  type UnlockRule,
  type WalletResponse,
} from '../../../../src/types/api/character.ts';
import { toEpochMsOrNull } from './convert.ts';

/** 沒有造型資料時：預設色、三類都不佩戴（FR-CHAR-06） */
export const DEFAULT_LOOK: CharacterLookResponse = {
  colorId: 'default',
  faceId: null,
  hatId: null,
  accessoryId: null,
  sockId: null,
  specialId: null,
  updatedAt: null,
};

interface LookRow {
  color_id: string;
  face_id: string | null;
  hat_id: string | null;
  accessory_id: string | null;
  sock_id: string | null;
  special_id: string | null;
  updated_at: string | null;
}

const toLook = (row: LookRow): CharacterLookResponse => ({
  colorId: row.color_id,
  faceId: row.face_id,
  hatId: row.hat_id,
  accessoryId: row.accessory_id,
  sockId: row.sock_id,
  specialId: row.special_id,
  updatedAt: toEpochMsOrNull(row.updated_at),
});

/** 規則格式不對時當成沒有條件，不讓整個目錄讀取失敗 */
const toUnlockRule = (value: unknown): UnlockRule | null => {
  if (value === null) return null;
  const parsed = unlockRuleSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
};

type Progress = Partial<Record<UnlockMetric, number>>;

/** 目標款的進度（資料庫函式只回傳本人的）；讀不到時回傳 null，前端不顯示進度，不讓目錄讀取失敗 */
async function getProgress(db: SupabaseClient): Promise<Progress | null> {
  const { data, error } = await db.rpc('get_character_progress');
  if (error) {
    console.error('get_character_progress failed', error);
    return null;
  }
  return (data ?? {}) as Progress;
}

const progressOf = (rule: UnlockRule | null, progress: Progress | null): number | null =>
  rule && progress ? (progress[rule.metric] ?? 0) : null;

export async function getLook(db: SupabaseClient): Promise<CharacterLookResponse> {
  const { data, error } = await db
    .from('character_looks')
    .select('color_id, face_id, hat_id, accessory_id, sock_id, special_id, updated_at')
    .maybeSingle<LookRow>();
  if (error) throw error;
  return data ? toLook(data) : DEFAULT_LOOK;
}

export async function saveLook(
  admin: SupabaseClient,
  userId: string,
  look: SaveLookRequest,
): Promise<CharacterLookResponse> {
  const { data, error } = await admin.rpc('save_character_look', {
    p_user_id: userId,
    p_color_id: look.colorId,
    p_face_id: look.faceId,
    p_hat_id: look.hatId,
    p_accessory_id: look.accessoryId,
    p_sock_id: look.sockId,
    p_special_id: look.specialId,
  });
  if (error) throw error;
  const result = data as { error: 'item_not_owned' } | CharacterLookResponse;
  if ('error' in result) throw new EndpointError(result.error);
  return result;
}

interface ColorRow {
  id: string;
  name: string;
  hex: string | null;
  acquire: 'default' | 'goal';
  price: number | null;
  unlock_rule: unknown;
  sort_order: number;
}

export async function listColors(db: SupabaseClient): Promise<ColorListResponse> {
  const [colors, owned, progress] = await Promise.all([
    db
      .from('character_colors')
      .select('id, name, hex, acquire, price, unlock_rule, sort_order')
      .eq('status', 'active')
      .order('sort_order')
      .returns<ColorRow[]>(),
    db.from('user_colors').select('color_id').returns<{ color_id: string }[]>(),
    getProgress(db),
  ]);
  if (colors.error) throw colors.error;
  if (owned.error) throw owned.error;
  const ownedIds = new Set(owned.data.map((row) => row.color_id));
  return {
    items: colors.data.map((row) => {
      const unlockRule = toUnlockRule(row.unlock_rule);
      return {
        id: row.id,
        name: row.name,
        hex: row.hex,
        acquire: row.acquire,
        price: row.price,
        unlockRule,
        progress: progressOf(unlockRule, progress),
        sortOrder: row.sort_order,
        isOwned: row.acquire === 'default' || ownedIds.has(row.id),
      };
    }),
  };
}

interface AccessoryRow {
  id: string;
  name: string;
  category: AccessoryCategory;
  acquire: 'basic' | 'goal' | 'event';
  price: number;
  unlock_rule: unknown;
  event_start: string | null;
  event_end: string | null;
  sort_order: number;
}

/** 使用者目前時區的今天（YYYY-MM-DD）；查不到時區就用台北 */
async function localToday(db: SupabaseClient): Promise<string> {
  const { data } = await db.from('profiles').select('timezone').maybeSingle<{ timezone: string }>();
  const timezone = data?.timezone ?? 'Asia/Taipei';
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date());
  }
}

/** 活動款的進度（活動期間內的次數）；每個活動期間查一次，讀不到的期間不顯示進度 */
async function getEventProgress(
  db: SupabaseClient,
  windows: { start: string; end: string }[],
): Promise<Map<string, Progress>> {
  const result = new Map<string, Progress>();
  const unique = [...new Map(windows.map((w) => [`${w.start}/${w.end}`, w])).values()];
  await Promise.all(
    unique.map(async ({ start, end }) => {
      const { data, error } = await db.rpc('get_character_event_progress', {
        p_start: start,
        p_end: end,
      });
      if (error) {
        console.error('get_character_event_progress failed', error);
        return;
      }
      result.set(`${start}/${end}`, (data ?? {}) as Progress);
    }),
  );
  return result;
}

export async function listAccessories(db: SupabaseClient): Promise<AccessoryListResponse> {
  const [accessories, owned, progress, today] = await Promise.all([
    db
      .from('accessories')
      .select('id, name, category, acquire, price, unlock_rule, event_start, event_end, sort_order')
      .eq('status', 'active')
      .order('category')
      .order('sort_order')
      .returns<AccessoryRow[]>(),
    db.from('user_accessories').select('accessory_id').returns<{ accessory_id: string }[]>(),
    getProgress(db),
    localToday(db),
  ]);
  if (accessories.error) throw accessories.error;
  if (owned.error) throw owned.error;
  const ownedIds = new Set(owned.data.map((row) => row.accessory_id));
  const isEventActive = (row: AccessoryRow) =>
    row.acquire === 'event' &&
    row.event_start !== null &&
    row.event_end !== null &&
    row.event_start <= today &&
    today <= row.event_end;
  // 活動款不在活動期間時，未擁有的人看不到；已擁有的照常顯示（coins.md「活動款」）
  const visible = accessories.data.filter(
    (row) => row.acquire !== 'event' || ownedIds.has(row.id) || isEventActive(row),
  );
  const eventProgress = await getEventProgress(
    db,
    visible.flatMap((row) =>
      isEventActive(row) && row.unlock_rule !== null
        ? [{ start: row.event_start!, end: row.event_end! }]
        : [],
    ),
  );
  return {
    items: visible.map((row) => {
      const unlockRule = toUnlockRule(row.unlock_rule);
      const active = isEventActive(row);
      // 活動結束後不再計算進度；沒有進度時前端不顯示「n / m」
      const rowProgress =
        row.acquire === 'event'
          ? active
            ? (eventProgress.get(`${row.event_start}/${row.event_end}`) ?? null)
            : null
          : progress;
      return {
        id: row.id,
        name: row.name,
        category: row.category,
        acquire: row.acquire,
        price: row.price,
        eventStart: row.event_start ?? null,
        eventEnd: row.event_end ?? null,
        isEventActive: active,
        unlockRule,
        progress: progressOf(unlockRule, rowProgress),
        sortOrder: row.sort_order,
        isOwned: ownedIds.has(row.id),
      };
    }),
  };
}

/** 沒有錢包資料時兩種幣都是 0 */
export async function getWallet(db: SupabaseClient): Promise<WalletResponse> {
  const { data, error } = await db
    .from('wallets')
    .select('coin_balance, gem_balance')
    .maybeSingle<{ coin_balance: number; gem_balance: number }>();
  if (error) throw error;
  return { coinBalance: data?.coin_balance ?? 0, gemBalance: data?.gem_balance ?? 0 };
}

/**
 * 某一天（紀錄的 localDate）本人得到的荷包蛋：運動獎勵、目標獎勵，以及列在週一的每週目標獎勵。
 * 首頁用它判斷今天的目標獎勵、本週的每週目標獎勵發了沒
 */
export async function listCoinGrants(
  db: SupabaseClient,
  date: string,
): Promise<CoinGrantListResponse> {
  const { data, error } = await db
    .from('coin_grants')
    .select('type, amount')
    .eq('local_date', date)
    .order('type')
    .returns<CoinGrantItem[]>();
  if (error) throw error;
  return { items: data.map(({ type, amount }) => ({ type, amount })) };
}

type PurchaseResult =
  | WalletResponse
  | { error: 'not_found' | 'already_owned' | 'conflict' }
  | { error: 'insufficient_coins'; shortfall: number };

export async function purchaseItem(
  admin: SupabaseClient,
  userId: string,
  request: PurchaseRequest,
): Promise<PurchaseResponse> {
  const { data, error } = await admin.rpc('purchase_character_item', {
    p_user_id: userId,
    p_item_kind: request.itemKind,
    p_item_id: request.itemId,
    p_request_id: request.requestId,
  });
  if (error) throw error;
  const result = data as PurchaseResult;
  if ('error' in result) {
    throw new EndpointError(
      result.error,
      result.error === 'insufficient_coins' ? { shortfall: result.shortfall } : {},
    );
  }
  return {
    wallet: { coinBalance: result.coinBalance, gemBalance: result.gemBalance },
    itemKind: request.itemKind,
    itemId: request.itemId,
  };
}

type ExchangeResult =
  WalletResponse | { error: 'invalid_request' | 'insufficient_gems' | 'conflict' };

/** 鹹酥雞換荷包蛋：匯率、餘額與重送由資料庫函式 exchange_gems 在同一個交易判定（FR-COIN-09、NFR-COIN-03、04） */
export async function exchangeGems(
  admin: SupabaseClient,
  userId: string,
  request: ExchangeRequest,
): Promise<ExchangeResponse> {
  const { data, error } = await admin.rpc('exchange_gems', {
    p_user_id: userId,
    p_gems: request.gems,
    p_request_id: request.requestId,
  });
  if (error) throw error;
  const result = data as ExchangeResult;
  if ('error' in result) throw new EndpointError(result.error);
  return { wallet: { coinBalance: result.coinBalance, gemBalance: result.gemBalance } };
}

import { z } from 'zod';

import { RAINBOW_COLOR } from '@/components/mascotLook';
import { apiClient } from '@/lib/apiClient';
import {
  accessoryListResponseSchema,
  characterLookSchema,
  coinGrantListResponseSchema,
  colorListResponseSchema,
  createGemOrderResponseSchema,
  gemOrderSchema,
  exchangeResponseSchema,
  purchaseResponseSchema,
  walletSchema,
  type CharacterLookResponse,
} from '@/types/api/character';

import type { CharacterApi, ShopApi } from './api';

// 測試工具 API 的回應（POST /test/outfit）
const grantedTestOutfitSchema = z.object({
  granted: z
    .object({ kind: z.enum(['accessory', 'color']), id: z.string(), name: z.string() })
    .nullable(),
});
import type { CharacterLook } from './types';

// 沒有儲存過的造型 updatedAt 是 null，前端當成 0
const toLook = ({ updatedAt, ...look }: CharacterLookResponse): CharacterLook => ({
  ...look,
  updatedAt: updatedAt ?? 0,
});

// 接 /api/v1/character、/wallet、/shop（#142、#266）。錯誤直接丟出 ApiError，畫面只分成功或失敗
export const httpCharacterApi: CharacterApi = {
  getLook: async () =>
    toLook(await apiClient.get('/character/look', { schema: characterLookSchema })),

  saveLook: async (input) =>
    toLook(await apiClient.put('/character/look', { body: input, schema: characterLookSchema })),

  async getColors() {
    const { items } = await apiClient.get('/character/colors', { schema: colorListResponseSchema });
    // 彩虹等漸層色沒有 hex，由前端畫
    return items.map((color) => ({ ...color, hex: color.hex ?? RAINBOW_COLOR }));
  },

  async getAccessories() {
    const { items } = await apiClient.get('/character/accessories', {
      schema: accessoryListResponseSchema,
    });
    return items;
  },
};

export const httpShopApi: ShopApi = {
  getWallet: () => apiClient.get('/wallet', { schema: walletSchema }),

  async getCoinGrants(day) {
    const { items } = await apiClient.get('/wallet/grants', {
      query: { date: day },
      schema: coinGrantListResponseSchema,
    });
    return items;
  },

  purchaseItem: (input) =>
    apiClient.post('/shop/purchases', { body: input, schema: purchaseResponseSchema }),

  // 鹹酥雞：建立訂單並取得綠界付款表單；入帳由綠界的付款結果通知決定（#216）
  buyGems: (input) =>
    apiClient.post('/gem-orders', { body: input, schema: createGemOrderResponseSchema }),
  getGemOrder: (id) => apiClient.get(`/gem-orders/${id}`, { schema: gemOrderSchema }),

  // 鹹酥雞換荷包蛋（#266）：匯率、餘額與重送由後端判定（FR-COIN-09、NFR-COIN-03）
  exchangeGems: (input) =>
    apiClient.post('/shop/exchanges', { body: input, schema: exchangeResponseSchema }),
  // 首頁的每日達標獎勵視窗（#187）沒有後端：達成每日目標的荷包蛋由新增紀錄時發放（目標獎勵 +5，
  // FR-COIN-02、03），顯示在結算頁，這裡不再另外發，視窗不會跳出。首頁的「已領取」看 getCoinGrants
  claimDailyReward: async () => ({ wallet: await httpShopApi.getWallet(), isGranted: false }),

  async grantTestOutfit() {
    const { granted } = await apiClient.post('/test/outfit', { schema: grantedTestOutfitSchema });
    return granted;
  },
  async clearTestOutfits() {
    await apiClient.delete('/test/outfit');
  },
  async resetTodayCoinGrants() {
    await apiClient.delete('/test/coin-grants');
  },
  async grantTestCoins() {
    await apiClient.post('/test/coins');
  },
};

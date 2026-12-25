import type { ItemKind } from './types';

// 從角色衣櫃前往商店並直接打開某件商品的購買視窗：放在路由 state，重新整理或上一頁不會再打開
export type ShopLinkState = { buy: { kind: ItemKind; id: string } };

export const shopLinkState = (kind: ItemKind, id: string): ShopLinkState => ({ buy: { kind, id } });

export function readShopLinkState(state: unknown): ShopLinkState['buy'] | null {
  if (typeof state !== 'object' || state === null || !('buy' in state)) return null;
  const { buy } = state as Partial<ShopLinkState>;
  return buy && (buy.kind === 'accessory' || buy.kind === 'color') && typeof buy.id === 'string'
    ? buy
    : null;
}

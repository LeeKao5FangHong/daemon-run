export const characterKeys = {
  look: ['character', 'look'] as const,
  colors: ['character', 'colors'] as const,
  accessories: ['character', 'accessories'] as const,
  wallet: ['character', 'wallet'] as const,
  coinGrants: (day: string) => ['character', 'coin-grants', day] as const,
  // App 內購買：App 商店上架的鹹酥雞商品（#241 PoC）
  appStoreProducts: (store: string) => ['character', 'app-store-products', store] as const,
};

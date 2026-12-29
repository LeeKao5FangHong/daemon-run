export const characterKeys = {
  look: ['character', 'look'] as const,
  colors: ['character', 'colors'] as const,
  accessories: ['character', 'accessories'] as const,
  wallet: ['character', 'wallet'] as const,
  gemOrder: (id: string) => ['character', 'gem-order', id] as const,
  coinGrants: (day: string) => ['character', 'coin-grants', day] as const,
};

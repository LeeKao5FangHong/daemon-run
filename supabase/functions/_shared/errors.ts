// 端點錯誤代碼（21-supabase-schema design.md「端點錯誤格式統一」）。
// 代碼清單與 src/types/api/errors.ts 的 errorCodeSchema 相同（errors.test.ts 比對）。

export const endpointErrorStatus = {
  duration_too_short: 422,
  invalid_file_type: 422,
  invalid_gpx: 422,
  file_too_large: 413,
  possible_duplicate: 409,
  field_read_only: 422,
  conflict: 409,
  not_found: 404,
  invalid_password: 401,
  unauthorized: 401,
  invalid_request: 400,
  invalid_credentials: 401,
  account_locked: 429,
  email_taken: 409,
  email_not_verified: 403,
  verification_link_invalid: 410,
  code_invalid: 422,
  code_expired: 410,
  profile_required: 409,
  csrf_rejected: 403,
  rate_limited: 429,
  unsubscribe_link_invalid: 410,
  invite_invalid: 422,
  invite_self: 422,
  already_friend: 409,
  blocked_by_me: 409,
  friend_limit_reached: 409,
  // 角色系統（#142）：造型含未擁有的物品、重複購買、荷包蛋不足
  item_not_owned: 403,
  already_owned: 409,
  insufficient_coins: 409,
  // 個人存取金鑰（#247）：金鑰只能讀；數量達上限
  access_key_forbidden: 403,
  access_key_limit_reached: 409,
  // App 內購買鹹酥雞（#241 PoC）：這個 App 商店目前不能用（正式環境的測試商店、還沒串接的商店）；購買憑證驗證失敗
  store_unavailable: 422,
  purchase_invalid: 422,
} as const;

export type EndpointErrorCode = keyof typeof endpointErrorStatus;

export class EndpointError extends Error {
  readonly code: EndpointErrorCode;
  readonly status: number;
  /** code_invalid 時的剩餘次數（AC-AUTH-15） */
  readonly remainingAttempts?: number;
  /** insufficient_coins 時還差的荷包蛋（FR-SHOP-06） */
  readonly shortfall?: number;

  constructor(
    code: EndpointErrorCode,
    options: { remainingAttempts?: number; shortfall?: number } = {},
  ) {
    super(code);
    this.name = 'EndpointError';
    this.code = code;
    this.status = endpointErrorStatus[code];
    this.remainingAttempts = options.remainingAttempts;
    this.shortfall = options.shortfall;
  }
}

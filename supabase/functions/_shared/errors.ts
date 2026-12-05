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
  reset_link_invalid: 410,
  csrf_rejected: 403,
  rate_limited: 429,
} as const;

export type EndpointErrorCode = keyof typeof endpointErrorStatus;

export class EndpointError extends Error {
  readonly code: EndpointErrorCode;
  readonly status: number;

  constructor(code: EndpointErrorCode) {
    super(code);
    this.name = 'EndpointError';
    this.code = code;
    this.status = endpointErrorStatus[code];
  }
}

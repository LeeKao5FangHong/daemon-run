// 端點錯誤代碼（21-supabase-schema design.md「端點錯誤格式統一」）。
// 前端 src/lib/apiError.ts 的 ApiErrorCode 包含這裡全部的代碼。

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

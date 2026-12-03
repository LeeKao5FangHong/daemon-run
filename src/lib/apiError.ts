// 統一的 API 錯誤。元件與 Hook 只處理這一種錯誤（react-patterns.md「載入與錯誤」），
// 不依賴 Supabase 的錯誤型別，換後端時只要換轉換函式。

/** 端點錯誤代碼（21-supabase-schema design.md「端點錯誤格式統一」）與前端自己的分類 */
export type ApiErrorCode =
  | 'duration_too_short'
  | 'invalid_file_type'
  | 'invalid_gpx'
  | 'file_too_large'
  | 'possible_duplicate'
  | 'field_read_only'
  | 'conflict'
  | 'not_found'
  | 'invalid_password'
  | 'unauthorized'
  | 'invalid_request'
  | 'forbidden'
  | 'network'
  | 'unknown';

const ENDPOINT_CODES: ReadonlySet<string> = new Set<ApiErrorCode>([
  'duration_too_short',
  'invalid_file_type',
  'invalid_gpx',
  'file_too_large',
  'possible_duplicate',
  'field_read_only',
  'conflict',
  'not_found',
  'invalid_password',
  'unauthorized',
  'invalid_request',
]);

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  /** 給使用者看的訊息 key，對應 locales 的 errors.<code> */
  readonly messageKey: string;

  constructor(status: number, code: ApiErrorCode) {
    super(code);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.messageKey = `errors.${code}`;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** 把 PostgREST、Auth 或網路錯誤轉成 ApiError；不保留原始訊息，避免顯示英文例外給使用者 */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;

  if (error instanceof TypeError) return new ApiError(0, 'network');

  if (isRecord(error)) {
    // PostgREST：查不到單筆資料
    if (error.code === 'PGRST116') return new ApiError(404, 'not_found');
    // Postgres：權限不足
    if (error.code === '42501') return new ApiError(403, 'forbidden');
    // Supabase Auth：沒有登入或 session 失效
    if (error.status === 401) return new ApiError(401, 'unauthorized');
  }

  return new ApiError(500, 'unknown');
}

/** 讀取 Edge Function 失敗時的回應：`{ "error": { "code": string } }` */
export async function fromFunctionResponse(response: Response): Promise<ApiError> {
  try {
    const body: unknown = await response.json();
    if (isRecord(body) && isRecord(body.error) && typeof body.error.code === 'string') {
      const { code } = body.error;
      if (ENDPOINT_CODES.has(code)) return new ApiError(response.status, code as ApiErrorCode);
    }
  } catch {
    // 回應不是 JSON，當成未知錯誤
  }
  return new ApiError(response.status, 'unknown');
}

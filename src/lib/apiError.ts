// 統一的 API 錯誤。元件與 Hook 只處理這一種錯誤（react-patterns.md「載入與錯誤」），
// 不依賴 Supabase 的錯誤型別，換後端時只要換轉換函式。

import { errorCodeSchema, type ErrorCode } from '@/types/api/errors';

/** /api/v1 的錯誤代碼（src/types/api/errors.ts）與前端自己的分類 */
export type ApiErrorCode = ErrorCode | 'forbidden' | 'network' | 'unknown';

const ENDPOINT_CODES: ReadonlySet<string> = new Set<string>(errorCodeSchema.options);

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  /** 給使用者看的訊息 key，對應 locales 的 errors.<code> */
  readonly messageKey: string;
  /** 只有 code_invalid 會帶：驗證碼還能輸錯的次數（AC-AUTH-15） */
  readonly remainingAttempts?: number;

  constructor(status: number, code: ApiErrorCode, remainingAttempts?: number) {
    super(code);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.messageKey = `errors.${code}`;
    if (remainingAttempts !== undefined) this.remainingAttempts = remainingAttempts;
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

/** 讀取 /api/v1 失敗時的回應：`{ "error": { "code": string, "remainingAttempts"?: number } }` */
export async function fromFunctionResponse(response: Response): Promise<ApiError> {
  try {
    const body: unknown = await response.json();
    if (isRecord(body) && isRecord(body.error) && typeof body.error.code === 'string') {
      const { code, remainingAttempts } = body.error;
      if (ENDPOINT_CODES.has(code)) {
        const attempts =
          code === 'code_invalid' && typeof remainingAttempts === 'number'
            ? remainingAttempts
            : undefined;
        return new ApiError(response.status, code as ApiErrorCode, attempts);
      }
    }
  } catch {
    // 回應不是 JSON，當成未知錯誤
  }
  return new ApiError(response.status, 'unknown');
}

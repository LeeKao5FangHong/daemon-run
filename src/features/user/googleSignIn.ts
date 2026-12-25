// Google 登入（FR-AUTH-12）：整頁導向後端，由後端處理授權與登入 Cookie，前端拿不到 token（NFR-AUTH-04）
export const GOOGLE_SIGN_IN_PATH = '/api/v1/auth/google/start';

/** 登入失敗或使用者取消時，後端導回登入頁並帶上的查詢參數 */
export const GOOGLE_FAILED_PARAM = 'google';
export const GOOGLE_FAILED_VALUE = 'failed';

export function startGoogleSignIn(): void {
  window.location.assign(GOOGLE_SIGN_IN_PATH);
}

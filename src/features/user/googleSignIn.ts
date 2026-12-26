// Google 登入（FR-AUTH-12）：整頁導向後端，由後端處理授權與登入 Cookie，前端拿不到 token（NFR-AUTH-04）
export const GOOGLE_SIGN_IN_PATH = '/api/v1/auth/google/start';

/** 登入失敗或使用者取消時，後端導回登入頁並帶上的查詢參數 */
export const GOOGLE_FAILED_PARAM = 'google';
export const GOOGLE_FAILED_VALUE = 'failed';

export function startGoogleSignIn(): void {
  window.location.assign(GOOGLE_SIGN_IN_PATH);
}

/**
 * 沒有密碼的帳號做敏感操作前，重新用 Google 登入確認（FR-ACC-11）。
 * 後端確認是同一個帳號後回到設定頁並帶 ?reauth=delete（成功，接著申請刪除）或 ?reauth=failed（取消或失敗）
 */
export const REAUTH_PARAM = 'reauth';
export const REAUTH_DELETE_VALUE = 'delete';
export const REAUTH_FAILED_VALUE = 'failed';

export function startGoogleReauthForDeletion(): void {
  window.location.assign(`${GOOGLE_SIGN_IN_PATH}?${REAUTH_PARAM}=${REAUTH_DELETE_VALUE}`);
}

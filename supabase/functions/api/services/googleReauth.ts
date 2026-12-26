// 沒有密碼的帳號做敏感操作前，重新用 Google 登入確認（FR-ACC-11、AC-ACC-16；暫定 5 分鐘內有效）。
// 證明來自 Supabase 簽發的 access token 裡的 amr 欄位：每種登入方式都記一筆 { method, timestamp }，
// 用 Google 登入是 method "oauth"。token 本身已由 requireSession 向 Supabase Auth 驗證過，這裡只讀內容。
export const REAUTH_WINDOW_MS = 5 * 60 * 1000;

function payloadOf(token: string): Record<string, unknown> | null {
  const part = token.split('.')[1];
  if (!part) return null;
  try {
    const base64 = part.replaceAll('-', '+').replaceAll('_', '/');
    const json = new TextDecoder().decode(
      Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')), (c) =>
        c.charCodeAt(0),
      ),
    );
    const payload: unknown = JSON.parse(json);
    return payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** access token 裡最近一次用 Google（OAuth）登入的時間（毫秒）；沒有時為 undefined */
export function lastGoogleAuthAt(accessToken: string): number | undefined {
  const amr = payloadOf(accessToken)?.amr;
  if (!Array.isArray(amr)) return undefined;
  let latest: number | undefined;
  for (const entry of amr as unknown[]) {
    if (!entry || typeof entry !== 'object') continue;
    const { method, timestamp } = entry as { method?: unknown; timestamp?: unknown };
    if (method !== 'oauth' || typeof timestamp !== 'number') continue;
    const at = timestamp * 1000;
    if (latest === undefined || at > latest) latest = at;
  }
  return latest;
}

/** 5 分鐘內有用 Google 登入確認過（時間在未來超過一分鐘的當作無效） */
export function hasRecentGoogleAuth(accessToken: string, now = Date.now()): boolean {
  const at = lastGoogleAuthAt(accessToken);
  return at !== undefined && at <= now + 60_000 && now - at <= REAUTH_WINDOW_MS;
}

/** token 的使用者 id（不驗證簽章，也不管有沒有過期）：只用來擋「登入中的人和 Google 帳號不同」 */
export function subjectOf(accessToken: string): string | undefined {
  const sub = payloadOf(accessToken)?.sub;
  return typeof sub === 'string' ? sub : undefined;
}

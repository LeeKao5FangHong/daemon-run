// 退訂連結的 token（#40；NFR-NOTI-04「退訂連結免登入，帶有簽章的一次性 token」）。
// 格式：base64url(JSON 內容).base64url(HMAC-SHA256)。簽章用 Edge Function secret UNSUBSCRIBE_SECRET；
// 「一次性」由資料庫記下用過的 nonce（unsubscribe_weekly_summary_email）。

/** 退訂連結的有效期限 */
export const UNSUBSCRIBE_TOKEN_TTL_DAYS = 30;

export interface UnsubscribePayload {
  userId: string;
  /** 每個連結不同，用來判斷是否用過 */
  nonce: string;
  /** 到期時間（epoch ms） */
  expiresAt: number;
}

interface EncodedPayload {
  u: string;
  t: 'weekly_summary';
  n: string;
  e: number;
}

const encoder = new TextEncoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text)) return null;
  try {
    const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
}

function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export function newNonce(): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(16)));
}

/** 產生每週摘要的退訂 token */
export async function signUnsubscribeToken(
  secret: string,
  { userId, nonce, expiresAt }: UnsubscribePayload,
): Promise<string> {
  const body: EncodedPayload = { u: userId, t: 'weekly_summary', n: nonce, e: expiresAt };
  const encoded = toBase64Url(encoder.encode(JSON.stringify(body)));
  const signature = await crypto.subtle.sign(
    'HMAC',
    await hmacKey(secret),
    encoder.encode(encoded),
  );
  return `${encoded}.${toBase64Url(new Uint8Array(signature))}`;
}

/** 驗證簽章與期限；不符時回傳 null（不區分原因，結果頁都顯示連結已失效） */
export async function verifyUnsubscribeToken(
  secret: string,
  token: string,
  now = Date.now(),
): Promise<UnsubscribePayload | null> {
  const [encoded, signatureText, extra] = token.split('.');
  if (!encoded || !signatureText || extra !== undefined) return null;
  const signature = fromBase64Url(signatureText);
  if (!signature) return null;
  const isValid = await crypto.subtle.verify(
    'HMAC',
    await hmacKey(secret),
    signature,
    encoder.encode(encoded),
  );
  if (!isValid) return null;

  const raw = fromBase64Url(encoded);
  if (!raw) return null;
  let body: Partial<EncodedPayload>;
  try {
    body = JSON.parse(new TextDecoder().decode(raw)) as Partial<EncodedPayload>;
  } catch {
    return null;
  }
  if (
    body.t !== 'weekly_summary' ||
    typeof body.u !== 'string' ||
    typeof body.n !== 'string' ||
    typeof body.e !== 'number' ||
    body.e <= now
  ) {
    return null;
  }
  return { userId: body.u, nonce: body.n, expiresAt: body.e };
}

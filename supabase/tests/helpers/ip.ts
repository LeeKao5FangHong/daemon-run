// 測試用的使用者 IP（文件用的 IPv6 範圍 2001:db8::/32）。每個請求、每個測試帳號用不同 IP，
// 測試之間不共用 Supabase Auth 的頻率限制額度。要有 AUTH_SECRET_KEY 才會真的轉送給 Supabase。

function randomHextet(): string {
  return Math.floor(Math.random() * 0xffff).toString(16);
}

export function randomTestIp(): string {
  return `2001:db8:${randomHextet()}:${randomHextet()}::${randomHextet()}`;
}

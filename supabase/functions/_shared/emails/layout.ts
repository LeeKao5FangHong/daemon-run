// 通知信共用的排版與格式（Penpot「#27 通知」27-04；外觀與 supabase/templates/confirmation.html 相同）。
// 信件只能用表格排版與寫在標籤上的樣式；網路字體在多數信箱不會載入，字型要寫備用字。

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function partsOf(at: number, timeZone: string): Record<string, string> {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

/** 使用者時區的日期，例如 2026/12/14（NFR-COM-10） */
export function formatDate(at: number, timeZone: string): string {
  const p = partsOf(at, timeZone);
  return `${p.year}/${p.month}/${p.day}`;
}

/** 使用者時區的日期與時間，例如 2026/12/14 09:30 */
export function formatDateTime(at: number, timeZone: string): string {
  const p = partsOf(at, timeZone);
  return `${p.year}/${p.month}/${p.day} ${p.hour}:${p.minute}`;
}

/** 運動時間，例如 2 小時 30 分、45 分 */
export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} 分`;
  return rest === 0 ? `${hours} 小時` : `${hours} 小時 ${rest} 分`;
}

export interface EmailBlock {
  /** 一段文字；HTML 版會跳脫 */
  paragraph?: string;
  /** 主要按鈕 */
  button?: { label: string; url: string };
  /** 小字 */
  note?: string;
}

const FONT = "'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', 'Heiti TC', sans-serif";
/**
 * 頁首的 App 圖示。要用完整的公開網址；與 supabase/templates/confirmation.html 相同。
 * public/email/app-icon.png 目前只部署在測試站（2026-12-21 實測正式站與 daemon-run.vercel.app 都是 404），
 * 正式站上線這張圖後改回正式站。
 */
const APP_ICON_URL = 'https://beta.daemon-run.app/email/app-icon.png';
const INK = '#0a3f77';

function blockHtml(block: EmailBlock): string {
  if (block.button) {
    return `<tr><td style="padding: 24px 24px 0 24px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#ebff76" style="background-color: #ebff76; border: 2px solid ${INK}; border-radius: 28px"><a href="${escapeHtml(block.button.url)}" style="display: block; padding: 15px 24px; font-size: 16px; line-height: 24px; font-weight: 700; color: ${INK}; text-decoration: none">${escapeHtml(block.button.label)}</a></td></tr></table></td></tr>`;
  }
  if (block.note) {
    return `<tr><td style="padding: 16px 24px 0 24px; font-size: 13px; line-height: 21px; color: #5b7393">${escapeHtml(block.note)}</td></tr>`;
  }
  return `<tr><td style="padding: 16px 24px 0 24px; font-size: 15px; line-height: 26px; color: ${INK}">${escapeHtml(block.paragraph ?? '').replaceAll('\n', '<br />')}</td></tr>`;
}

function blockText(block: EmailBlock): string {
  if (block.button) return `${block.button.label}：${block.button.url}`;
  return block.note ?? block.paragraph ?? '';
}

export interface EmailContent {
  subject: string;
  /** 信箱列表的預覽文字 */
  preview: string;
  heading: string;
  blocks: EmailBlock[];
  /** 頁尾；每週摘要放退訂連結，帳號安全信註明無法取消訂閱 */
  footer: { text: string; link?: { label: string; url: string } };
}

export function renderEmail(content: EmailContent): RenderedEmail {
  const footerLink = content.footer.link
    ? ` <a href="${escapeHtml(content.footer.link.url)}" style="color: ${INK}">${escapeHtml(content.footer.link.label)}</a>`
    : '';
  const html = `<!doctype html>
<html lang="zh-Hant">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>${escapeHtml(content.subject)}</title></head>
<body style="margin: 0; padding: 0; background-color: #faf8ef">
<div style="display: none; max-height: 0; overflow: hidden; font-size: 1px; line-height: 1px; color: #faf8ef">${escapeHtml(content.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #faf8ef"><tr><td align="center" style="padding: 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 600px; background-color: #ffffff; font-family: ${FONT}; color: ${INK}">
<tr><td style="background-color: ${INK}; padding: 14px 24px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="padding: 0 12px 0 0; vertical-align: middle"><img src="${APP_ICON_URL}" width="48" height="48" alt="" style="display: block; width: 48px; height: 48px; border: 0" /></td>
<td style="vertical-align: middle; font-size: 26px; line-height: 30px; font-weight: 700; color: #faf8ef">daemon run</td>
</tr></table></td></tr>
<tr><td style="padding: 32px 24px 0 24px; font-size: 22px; line-height: 30px; font-weight: 700; color: ${INK}">${escapeHtml(content.heading)}</td></tr>
${content.blocks.map(blockHtml).join('\n')}
<tr><td style="padding: 32px 24px 24px 24px; font-size: 12px; line-height: 20px; color: #5b7393">${escapeHtml(content.footer.text)}${footerLink}</td></tr>
</table></td></tr></table>
</body>
</html>`;
  const footerText = content.footer.link
    ? `${content.footer.text} ${content.footer.link.label}：${content.footer.link.url}`
    : content.footer.text;
  const text = [content.heading, ...content.blocks.map(blockText), '—', footerText].join('\n\n');
  return { subject: content.subject, html, text };
}

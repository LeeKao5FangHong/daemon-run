// 條款檔的解析：檔頭（version、summary、requiresConsent）與正文。
// 正文只支援標題（##、###）、段落、清單（- ）與連結，其他語法會丟錯，由 scripts/check-legal.mjs 在 PR 檢查擋下。
// 檢查腳本在 Node 直接匯入這個檔案，所以不能用 Vite 專屬語法。

export type LegalInline =
  { type: 'text'; text: string } | { type: 'link'; text: string; href: string };

export type LegalBlock =
  | { type: 'heading'; level: 2 | 3; text: string }
  | { type: 'paragraph'; content: LegalInline[] }
  | { type: 'list'; items: LegalInline[][] };

export type LegalFile = {
  version: string;
  summary: string;
  requiresConsent: boolean;
  blocks: LegalBlock[];
};

const FRONT_MATTER = /^---\n([\s\S]*?)\n---\n/;
const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
// 站內路徑、https 與信箱；擋掉 javascript: 等協定
const SAFE_HREF = /^(\/(?!\/)|https:\/\/|mailto:)/;
const UNSUPPORTED = /^(#(?!#{1,2} )|####|\d+\. |[*+] |>|\||```|\s+\S)|\*\*|__|`|<[a-z/!]/i;

function parseInline(text: string): LegalInline[] {
  const parts: LegalInline[] = [];
  let index = 0;
  for (const match of text.matchAll(LINK)) {
    const [whole, label = '', href = ''] = match;
    if (!SAFE_HREF.test(href)) throw new Error(`不支援的連結：${href}`);
    if (match.index > index) parts.push({ type: 'text', text: text.slice(index, match.index) });
    parts.push({ type: 'link', text: label, href });
    index = match.index + whole.length;
  }
  if (index < text.length) parts.push({ type: 'text', text: text.slice(index) });
  return parts;
}

function parseBody(body: string): LegalBlock[] {
  const blocks: LegalBlock[] = [];
  let paragraph: string[] = [];
  let list: LegalInline[][] | undefined;

  const flush = () => {
    if (paragraph.length > 0) {
      blocks.push({ type: 'paragraph', content: parseInline(paragraph.join('')) });
    }
    if (list) blocks.push({ type: 'list', items: list });
    paragraph = [];
    list = undefined;
  };

  for (const line of body.split('\n')) {
    if (line.trim() === '') {
      flush();
      continue;
    }
    const heading = line.match(/^(#{2,3}) (.+)$/);
    if (heading) {
      flush();
      blocks.push({
        type: 'heading',
        level: heading[1] === '##' ? 2 : 3,
        text: heading[2] ?? '',
      });
      continue;
    }
    if (UNSUPPORTED.test(line)) throw new Error(`不支援的語法：${line.slice(0, 40)}`);
    if (line.startsWith('- ')) {
      if (paragraph.length > 0) flush();
      list = [...(list ?? []), parseInline(line.slice(2))];
      continue;
    }
    if (list) flush();
    paragraph.push(line);
  }
  flush();
  return blocks;
}

export function parseLegalFile(raw: string): LegalFile {
  const text = raw.replaceAll('\r\n', '\n');
  const header = text.match(FRONT_MATTER);
  if (!header) throw new Error('缺少檔頭');
  const fields = new Map(
    (header[1] ?? '').split('\n').map((line) => {
      const at = line.indexOf(':');
      return [line.slice(0, at).trim(), line.slice(at + 1).trim()] as const;
    }),
  );
  const version = fields.get('version') ?? '';
  const summary = fields.get('summary') ?? '';
  const requiresConsent = fields.get('requiresConsent') ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(version)) throw new Error('檔頭的 version 要是 YYYY-MM-DD');
  if (summary === '') throw new Error('檔頭缺少 summary');
  if (requiresConsent !== 'true' && requiresConsent !== 'false') {
    throw new Error('檔頭的 requiresConsent 要是 true 或 false');
  }
  return {
    version,
    summary,
    requiresConsent: requiresConsent === 'true',
    blocks: parseBody(text.slice(header[0].length)),
  };
}

import { describe, expect, it } from 'vitest';

import { currentVersion, legalDocumentSchema } from '@/types/legal';

import { loadLegalVersions } from './legal';
import { parseLegalFile } from './legalMarkdown';

const file = (
  body: string,
  header = 'version: 2027-01-01\nsummary: 第一版\nrequiresConsent: true',
) => `---\n${header}\n---\n\n${body}\n`;

describe('條款檔的解析', () => {
  it('讀出檔頭、標題、段落、清單與連結', () => {
    const raw = file(
      '開頭第一行，\n接到第二行。\n\n## 標題\n\n- 第一項\n- 見[隱私權政策](/privacy)。\n\n### 小標題\n\n結尾',
    );
    expect(parseLegalFile(raw)).toEqual({
      version: '2027-01-01',
      summary: '第一版',
      requiresConsent: true,
      blocks: [
        { type: 'paragraph', content: [{ type: 'text', text: '開頭第一行，接到第二行。' }] },
        { type: 'heading', level: 2, text: '標題' },
        {
          type: 'list',
          items: [
            [{ type: 'text', text: '第一項' }],
            [
              { type: 'text', text: '見' },
              { type: 'link', text: '隱私權政策', href: '/privacy' },
              { type: 'text', text: '。' },
            ],
          ],
        },
        { type: 'heading', level: 3, text: '小標題' },
        { type: 'paragraph', content: [{ type: 'text', text: '結尾' }] },
      ],
    });
  });

  it('Windows 換行也讀得到', () => {
    expect(parseLegalFile(file('內容').replaceAll('\n', '\r\n')).blocks).toHaveLength(1);
  });

  it.each([
    ['大標題', '# 標題'],
    ['粗體', '這是**重點**'],
    ['編號清單', '1. 第一'],
    ['巢狀清單', '- 第一\n  - 第二'],
    ['HTML', '<b>重點</b>'],
    ['表格', '| a | b |'],
    ['javascript 連結', '[按我](javascript:alert)'],
    ['協定相對連結', '[按我](//example.com)'],
  ])('不支援的語法會丟錯：%s', (_name, body) => {
    expect(() => parseLegalFile(file(body))).toThrow(/不支援/);
  });

  it.each([
    ['沒有檔頭', '內容'],
    ['版本格式不對', file('內容', 'version: 2027/1/1\nsummary: 一\nrequiresConsent: true')],
    ['沒有摘要', file('內容', 'version: 2027-01-01\nrequiresConsent: true')],
    ['沒寫是否需要同意', file('內容', 'version: 2027-01-01\nsummary: 一')],
  ])('檔頭不完整會丟錯：%s', (_name, raw) => {
    expect(() => parseLegalFile(raw)).toThrow(/檔頭/);
  });
});

describe('條款正文', () => {
  it.each(legalDocumentSchema.options)('%s 載入得到，第一個是目前版本', async (document) => {
    const versions = await loadLegalVersions(document);
    expect(versions[0]?.version).toBe(currentVersion(document));
    expect(versions[0]?.blocks.length).toBeGreaterThan(3);
  });
});

import { describe, expect, it } from 'vitest';

import { buildSearchDraft, parseSearchDraft } from './searchTags';

describe('parseSearchDraft', () => {
  it('不是以 # 開頭：整串都是輸入框的字', () => {
    expect(parseSearchDraft('晨跑 河濱')).toEqual({ tags: [], rest: '晨跑 河濱' });
  });

  it('完成的標籤變成標籤，最後一個還在輸入的 # 字留在輸入框', () => {
    expect(parseSearchDraft('#跑步 #河')).toEqual({ tags: ['跑步'], rest: '#河' });
    expect(parseSearchDraft('#跑步 #河 ')).toEqual({ tags: ['跑步', '河'], rest: '' });
  });

  it('標籤後面接的字是關鍵字，不會變成標籤', () => {
    expect(parseSearchDraft('#跑步 河濱')).toEqual({ tags: ['跑步'], rest: '河濱' });
    expect(parseSearchDraft('#跑步 河濱 公園')).toEqual({ tags: ['跑步'], rest: '河濱 公園' });
    expect(parseSearchDraft('#跑步 河濱', true)).toEqual({ tags: ['跑步'], rest: '河濱' });
  });

  it('已送出的搜尋（includeLast）：最後的 # 字也是標籤', () => {
    expect(parseSearchDraft('#跑步 #河濱', true)).toEqual({ tags: ['跑步', '河濱'], rest: '' });
  });

  it('組回搜尋文字', () => {
    expect(buildSearchDraft(['跑步'], '河濱')).toBe('#跑步 河濱');
  });
});

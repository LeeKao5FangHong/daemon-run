import { describe, expect, it } from 'vitest';

import { isSameLook, selectAccessory, selectColor } from './lookDraft';

const base = {
  colorId: 'default',
  faceId: null,
  hatId: null,
  accessoryId: null,
  sockId: null,
  specialId: null,
};

describe('衣櫃草稿', () => {
  it('AC-CHAR-03：帽子與面飾可以同時佩戴', () => {
    const draft = selectAccessory(selectAccessory(base, 'hat', 'cap'), 'face', 'sunglasses');
    expect(draft).toMatchObject({ hatId: 'cap', faceId: 'sunglasses' });
  });

  it('襪子是獨立的一類：不影響其他類，也能取消', () => {
    const worn = selectAccessory(selectAccessory(base, 'hat', 'cap'), 'sock', 'red-stripe-socks');
    expect(worn).toMatchObject({ hatId: 'cap', sockId: 'red-stripe-socks' });
    expect(selectAccessory(worn, 'sock', null)).toMatchObject({ hatId: 'cap', sockId: null });
    expect(isSameLook(worn, base)).toBe(false);
  });

  it('AC-CHAR-04：同類選另一件會取代原本那件', () => {
    const draft = selectAccessory(selectAccessory(base, 'hat', 'cap'), 'hat', 'headband');
    expect(draft.hatId).toBe('headband');
  });

  it('AC-CHAR-05：選「不佩戴」只清掉該類，其他類不受影響', () => {
    const worn = selectAccessory(selectAccessory(base, 'hat', 'cap'), 'face', 'sunglasses');
    const draft = selectAccessory(worn, 'hat', null);
    expect(draft).toMatchObject({ hatId: null, faceId: 'sunglasses' });
  });

  it('AC-CHAR-02：換顏色不影響配件，且能判斷是否有變更', () => {
    const draft = selectColor(base, 'sky');
    expect(draft.colorId).toBe('sky');
    expect(isSameLook(draft, base)).toBe(false);
    expect(isSameLook(base, { ...base })).toBe(true);
  });
});

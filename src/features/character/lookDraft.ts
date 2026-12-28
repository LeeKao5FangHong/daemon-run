import type { AccessoryCategory, SaveLookInput } from './types';

// 衣櫃草稿的規則（FR-CHAR-05、06）：四類（面飾、帽子、配件、襪子）每類最多一件；同類選另一件會取代原本那件，null 是「不佩戴」，不同類互不影響
const SLOT: Record<AccessoryCategory, 'faceId' | 'hatId' | 'accessoryId' | 'sockId' | 'specialId'> =
  {
    face: 'faceId',
    hat: 'hatId',
    accessory: 'accessoryId',
    sock: 'sockId',
    special: 'specialId',
  };

export const slotOf = (category: AccessoryCategory) => SLOT[category];

export function selectAccessory(
  draft: SaveLookInput,
  category: AccessoryCategory,
  id: string | null,
): SaveLookInput {
  return { ...draft, [SLOT[category]]: id };
}

export function selectColor(draft: SaveLookInput, colorId: string): SaveLookInput {
  return { ...draft, colorId };
}

export const toDraft = (look: SaveLookInput): SaveLookInput => ({
  colorId: look.colorId,
  faceId: look.faceId,
  hatId: look.hatId,
  accessoryId: look.accessoryId,
  sockId: look.sockId,
  specialId: look.specialId,
});

export const isSameLook = (a: SaveLookInput, b: SaveLookInput) =>
  a.colorId === b.colorId &&
  a.faceId === b.faceId &&
  a.hatId === b.hatId &&
  a.accessoryId === b.accessoryId &&
  a.sockId === b.sockId &&
  a.specialId === b.specialId;

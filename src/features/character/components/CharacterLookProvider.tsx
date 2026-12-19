import { useMemo, type ReactNode } from 'react';

import { MascotLookContext, DEFAULT_MASCOT_LOOK } from '@/components/mascotLook';
import { useAuth } from '@/features/user';

import { setSampleOwner } from '../api.sample';
import { useCharacterLook } from '../hooks/useCharacterLook';
import { useColors, useShopItems } from '../hooks/useShopItems';
import { toMascotLook } from '../mascotLook';

// 登入後所有吉祥物畫面的造型來源（FR-CHAR-10）。未登入、還沒建立角色，或還沒載到時是預設外觀
export function CharacterLookProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const isEnabled = status === 'signedIn' && (user?.hasProfile ?? false);
  // 要在下面的查詢之前切換；換帳號時查詢快取由 features/user/session.ts 清掉
  setSampleOwner(user?.id);
  const { data: look } = useCharacterLook({ isEnabled });
  const { data: colors } = useColors({ isEnabled });
  const { data: accessories } = useShopItems({ isEnabled });

  const value = useMemo(
    () =>
      isEnabled && look && colors && accessories
        ? toMascotLook(look, colors, accessories)
        : DEFAULT_MASCOT_LOOK,
    [isEnabled, look, colors, accessories],
  );

  return <MascotLookContext value={value}>{children}</MascotLookContext>;
}

import { useEffect, useRef } from 'react';

import { markOutfitSeen } from '../newOutfitStore';

// 消除新品提示的兩種方式。
// 一、在分類裡點過某件，再點另一件（或「不佩戴」、同一件）時，前一件的 NEW 消失。
// 回傳的函式在每次點卡片時呼叫
export function useSeenOnNextPick() {
  const lastPicked = useRef<string | null>(null);
  return (id: string | null) => {
    if (lastPicked.current) markOutfitSeen(lastPicked.current);
    lastPicked.current = id;
  };
}

// 二、看過某個分類後切到別的分類或離開衣櫃，那個分類的新品全部算看過
export function useSeenOnLeaveTab(tab: string, idsOfTab: (tab: string) => readonly string[]) {
  const idsRef = useRef(idsOfTab);
  useEffect(() => {
    idsRef.current = idsOfTab;
  });
  const activeTab = useRef<string | null>(null);
  useEffect(() => {
    activeTab.current = tab;
    return () => {
      activeTab.current = null;
      // 延到同一輪結束再判斷：開發模式的嚴格模式會立刻「清除再重跑」，那不是真的離開
      queueMicrotask(() => {
        if (activeTab.current === tab) return;
        for (const id of idsRef.current(tab)) markOutfitSeen(id);
      });
    };
  }, [tab]);
}

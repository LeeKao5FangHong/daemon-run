import { useState } from 'react';

// 選取模式與選中的紀錄；離開模式時清空
export function useSelection() {
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set());

  function exit() {
    setIsSelecting(false);
    setSelectedIds(new Set());
  }

  function toggleMode() {
    if (isSelecting) exit();
    else setIsSelecting(true);
  }

  function toggle(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  // 清除所有選中的紀錄，但留在選取模式
  function clear() {
    setSelectedIds(new Set());
  }

  return { isSelecting, selectedIds, toggleMode, toggle, clear, exit };
}

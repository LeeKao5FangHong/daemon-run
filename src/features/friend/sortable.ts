// 拖曳排序用的純函式：根據指標的垂直位置算出被拖的項目要放到第幾個

export type RowBox = { top: number; height: number };

/**
 * 指標在 y 時，被拖的第 from 個項目應該排到第幾個。
 * 指標越過某一列的中線，就排到那一列前面；越過最後一列的中線就排到最後。
 */
export function dragTargetIndex(rows: readonly RowBox[], y: number, from: number): number {
  const before = rows.findIndex((row) => y < row.top + row.height / 2);
  const insertBefore = before === -1 ? rows.length : before;
  // 把自己從原位置拿走之後，插入位置會往前一格
  const target = insertBefore > from ? insertBefore - 1 : insertBefore;
  return Math.min(Math.max(target, 0), rows.length - 1);
}

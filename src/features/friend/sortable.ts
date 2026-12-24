// 拖曳排序用的純函式：根據手指（滑鼠）移動的距離算出被拖的項目要放到第幾個

/** 被拖的項目最多能移動的距離：不能拖出清單上下緣 */
export function clampDelta(delta: number, from: number, count: number, step: number): number {
  return Math.min(Math.max(delta, -from * step), (count - 1 - from) * step);
}

/**
 * 被拖的第 from 個項目移動 delta（往下為正）之後該排第幾個。
 * step 是相鄰兩列的間距（列高加間隙）；拖過下一列的一半就算換位。
 */
export function dragTargetIndex(from: number, delta: number, step: number, count: number): number {
  const moved = Math.round(clampDelta(delta, from, count, step) / step);
  return Math.min(Math.max(from + moved, 0), count - 1);
}

/** 拖曳進行中，第 index 列要位移的格數：被拖的列跟手，被越過的列讓出一格 */
export function shiftOf(index: number, from: number, target: number): -1 | 0 | 1 {
  if (index === from) return 0;
  if (from < target && index > from && index <= target) return -1;
  if (target < from && index >= target && index < from) return 1;
  return 0;
}

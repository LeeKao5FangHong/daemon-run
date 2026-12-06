export const MAX_STATS_PER_CARD = 3;

// 依各項目需要的寬度分卡：每張卡 1 到 3 項，塞不下就換下一張。回傳每張卡的項目數
export function packStats(widths: readonly number[], available: number): number[] {
  const sizes: number[] = [];
  let used = 0;

  for (const width of widths) {
    const count = sizes.at(-1);
    if (count !== undefined && count < MAX_STATS_PER_CARD && used + width <= available) {
      sizes[sizes.length - 1] = count + 1;
      used += width;
    } else {
      sizes.push(1);
      used = width;
    }
  }

  return sizes;
}

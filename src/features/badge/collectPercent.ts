// 收集進度：已取得數 ÷ 全部數，四捨五入成整數百分比
export function collectPercent(earned: number, total: number): number {
  return total === 0 ? 0 : Math.round((earned / total) * 100);
}

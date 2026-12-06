// 目前頁面以 sky 膠囊標示並加粗，不只靠顏色
export function navLinkClass({ isActive }: { isActive: boolean }) {
  return `focus-ring rounded-full px-4 py-2 text-body hover:bg-surface-hover ${isActive ? 'bg-sky font-bold hover:bg-sky' : ''}`;
}

import type { ReactNode } from 'react';

// 設定裡的小標題：藍底膠囊（個人偏好的分區標題樣式）
const PILL = 'mb-1 self-start rounded-full bg-sky px-3.5 py-0.5 text-small font-bold text-ink';
// 只在手機版（< 1024px）換成膠囊，桌機維持 className 原本的樣子
const PILL_MOBILE =
  'max-lg:mb-1 max-lg:self-start max-lg:rounded-full max-lg:bg-sky max-lg:px-3.5 max-lg:py-0.5 max-lg:text-small max-lg:text-ink';

type SectionTitleProps = {
  as?: 'h2' | 'h3';
  id?: string;
  // 只有手機版用膠囊；桌機用 className 的樣式
  isMobileOnly?: boolean;
  className?: string;
  children: ReactNode;
};

// 要放在直向排列（flex-col）的容器裡，膠囊才不會被拉成整列寬
export function SectionTitle({
  as: Tag = 'h3',
  id,
  isMobileOnly = false,
  className = '',
  children,
}: SectionTitleProps) {
  return (
    <Tag id={id} className={isMobileOnly ? `${className} ${PILL_MOBILE}` : PILL}>
      {children}
    </Tag>
  );
}

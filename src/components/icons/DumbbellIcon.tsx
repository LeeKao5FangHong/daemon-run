import { Icon, type IconProps } from './Icon';

// 啞鈴：運動提醒
export function DumbbellIcon(props: IconProps) {
  return (
    <Icon {...props}>
      {/* 水平啞鈴順時針轉 45 度：從左上斜向右下 */}
      <path
        d="M7 8v8M17 8v8M7 12h10M4 10v4M20 10v4"
        stroke="currentColor"
        strokeWidth="2"
        transform="rotate(45 12 12)"
      />
    </Icon>
  );
}

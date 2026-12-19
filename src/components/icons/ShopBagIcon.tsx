import { Icon, type IconProps } from './Icon';

// 商店：購物紙袋（袋身透明，只有線條，加上方的提把）
export function ShopBagIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M5 8h14l-1 12H6L5 8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <path
        d="M9 10V7a3 3 0 0 1 6 0v3"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Icon>
  );
}

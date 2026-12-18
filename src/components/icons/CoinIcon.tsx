import { Icon, type IconProps } from './Icon';

// 遊戲幣：圓形硬幣加中間一道亮面
export function CoinIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle
        cx="12"
        cy="12"
        r="9"
        fill="currentColor"
        fillOpacity="0.25"
        stroke="currentColor"
        strokeWidth={2}
      />
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth={1.5} />
    </Icon>
  );
}

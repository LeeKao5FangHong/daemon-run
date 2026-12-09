import { Icon, type IconProps } from './Icon';

// 元件庫「Eye Off 隱藏密碼」的閉眼，下移到眼角與 EyeIcon 同高（y = 12），切換時位置不跳動
export function EyeOffIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M2 12C5.7 17.5 18.3 17.5 22 12M5.5 14.6L4 17.3M12 16.1L12 19.4M18.5 14.6L20 17.3"
        stroke="currentColor"
        strokeWidth="2"
      />
    </Icon>
  );
}

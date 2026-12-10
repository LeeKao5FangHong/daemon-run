import { Icon, type IconProps } from './Icon';

// 彩帶：一段波浪形的帶子，慶祝畫面的裝飾用
export function RibbonIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M2 7C5 3 8 11 12 7C16 3 19 11 22 7V12C19 16 16 8 12 12C8 16 5 8 2 12Z"
        fill="currentColor"
      />
    </Icon>
  );
}

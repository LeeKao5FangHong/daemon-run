import { Icon, type IconProps } from './Icon';

// 雙箭頭「>>」：直接跳到最後一個
export function SkipToLastIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 5l7 7-7 7M13 5l7 7-7 7" stroke="currentColor" strokeWidth={2} />
    </Icon>
  );
}

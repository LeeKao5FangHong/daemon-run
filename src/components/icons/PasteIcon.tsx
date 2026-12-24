import { Icon, type IconProps } from './Icon';

// 貼上：夾板上放一張紙
export function PasteIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="5" y="4" width="14" height="17" rx="2" stroke="currentColor" strokeWidth="2" />
      <rect x="9" y="2.5" width="6" height="4" rx="1" fill="currentColor" />
      <path d="M9 12h6M9 16h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </Icon>
  );
}

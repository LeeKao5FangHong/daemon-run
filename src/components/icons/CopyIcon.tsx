import { Icon, type IconProps } from './Icon';

// 複製：前後兩張疊起來的紙
export function CopyIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="9" y="9" width="11" height="12" rx="2" stroke="currentColor" strokeWidth="2" />
      <path
        d="M15 5.5V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </Icon>
  );
}

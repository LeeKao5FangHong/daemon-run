import { Icon, type IconProps } from './Icon';

export function NotebookIcon(props: IconProps) {
  return (
    <Icon viewBox="0 0 36 36" {...props}>
      <rect x="9" y="4.5" width="20" height="27" rx="3" stroke="currentColor" strokeWidth={2} />
      <path
        d="M6 11L12 11M6 18L12 18M6 25L12 25M16 12L24 12M16 18L24 18"
        stroke="currentColor"
        strokeWidth={2}
      />
    </Icon>
  );
}

import { Icon, type IconProps } from './Icon';

export function EyeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M2 12C5 6.5 19 6.5 22 12C19 17.5 5 17.5 2 12"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle cx="12" cy="12" r="3" fill="currentColor" />
    </Icon>
  );
}

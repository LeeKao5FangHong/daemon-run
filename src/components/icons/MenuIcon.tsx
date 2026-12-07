import { Icon, type IconProps } from './Icon';

export function MenuIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M4.79 7.2L19.2 7.2M4.79 12L19.2 12M4.79 16.79L19.2 16.79"
        stroke="currentColor"
        strokeWidth="2.6"
      />
    </Icon>
  );
}

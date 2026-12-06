import { Icon, type IconProps } from './Icon';

export function AlertIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9.6" stroke="currentColor" strokeWidth="2.5" />
      <path d="M12 6.79L12 13.2" stroke="currentColor" strokeWidth="3" />
      <circle cx="12" cy="16.8" r="1.44" fill="currentColor" />
    </Icon>
  );
}

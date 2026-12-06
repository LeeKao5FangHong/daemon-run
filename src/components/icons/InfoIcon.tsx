import { Icon, type IconProps } from './Icon';

export function InfoIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="2" />
      <path d="M12 11L12 17" stroke="currentColor" strokeWidth="2.4" />
      <circle cx="12" cy="7.5" r="1.4" fill="currentColor" />
    </Icon>
  );
}

import { Icon, type IconProps } from './Icon';

export function TimeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="8.73" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 7.09L12 12L15.27 14.18" stroke="currentColor" strokeWidth="1.8" />
    </Icon>
  );
}

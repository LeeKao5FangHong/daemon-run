import { Icon, type IconProps } from './Icon';

export function BackIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M15 5L8 12L15 19" stroke="currentColor" strokeWidth="2.6" />
    </Icon>
  );
}

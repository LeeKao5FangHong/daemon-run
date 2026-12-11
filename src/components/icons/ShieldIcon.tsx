import { Icon, type IconProps } from './Icon';

export function ShieldIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M12 3l8 3v6c0 4.6-3.3 7.7-8 9-4.7-1.3-8-4.4-8-9V6z"
        stroke="currentColor"
        strokeWidth={2}
      />
    </Icon>
  );
}

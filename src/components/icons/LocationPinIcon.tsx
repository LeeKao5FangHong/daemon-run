import { Icon, type IconProps } from './Icon';

export function LocationPinIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21zm0-14a2.5 2.5 0 100 5 2.5 2.5 0 000-5z"
        stroke="currentColor"
        strokeWidth={2}
      />
    </Icon>
  );
}

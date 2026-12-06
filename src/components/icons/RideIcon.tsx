import { Icon, type IconProps } from './Icon';

export function RideIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="5.5" cy="17" r="3.8" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="18.5" cy="17" r="3.8" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="15" cy="4.2" r="1.8" fill="currentColor" />
      <path
        d="M12 17.5L12 14L9 11.2L13 7.8L15.2 11L18 11"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </Icon>
  );
}

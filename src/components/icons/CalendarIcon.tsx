import { Icon, type IconProps } from './Icon';

export function CalendarIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect
        x="3"
        y="4.8"
        width="18"
        height="15.6"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M3 10.2L21 10.2M7.79 2.39L7.79 6.6M16.2 2.39L16.2 6.6"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </Icon>
  );
}

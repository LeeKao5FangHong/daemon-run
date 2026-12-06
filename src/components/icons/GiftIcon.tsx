import { Icon, type IconProps } from './Icon';

export function GiftIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect
        x="3.27"
        y="8.73"
        width="17.45"
        height="12"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M2.18 8.72L21.81 8.72M12 8.72L12 20.72M12 8.72C8.72 3.27 4.9 6.54 7.63 8.72M12 8.72C15.27 3.27 19.09 6.54 16.36 8.72"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </Icon>
  );
}

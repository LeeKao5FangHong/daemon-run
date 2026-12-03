import { Icon, type IconProps } from './Icon';

export function DistanceIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M12 21.81C6.54 15.27 4.9 12.54 4.9 9.27C4.9 5.35 8.08 2.18 12 2.18C15.91 2.18 19.09 5.35 19.09 9.27C19.09 12.54 17.45 15.27 12 21.81"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle cx="12" cy="9.27" r="2.51" stroke="currentColor" strokeWidth="1.8" />
    </Icon>
  );
}

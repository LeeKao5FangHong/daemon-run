import { Icon, type IconProps } from './Icon';

export function WalkIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="13" cy="4.2" r="1.9" fill="currentColor" />
      <path
        d="M12 8.2L11 14L14 17L15 21.5M11 14L10 17.5L7.5 21.5M12 8.2L9 10.5L8.5 13.5M12 8.2L14 11.5L17 12.5"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </Icon>
  );
}

import { Icon, type IconProps } from './Icon';

export function RunIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="15.5" cy="4.2" r="1.9" fill="currentColor" />
      <path
        d="M13 8L10 13.5L14 15.8L13 21M10 13.5L7.5 17L3.5 17M13 8L9.5 7.8L7 10.8M13 8L15.5 11.5L19.5 11.5"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </Icon>
  );
}

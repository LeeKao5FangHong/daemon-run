import { Icon, type IconProps } from './Icon';

export function MusicOffIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M9 18L9 11M9 5.5L19 3.5L19 13.5M3.5 3.5L20.5 20.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="6.5" cy="18" r="2.5" stroke="currentColor" strokeWidth="2" />
    </Icon>
  );
}

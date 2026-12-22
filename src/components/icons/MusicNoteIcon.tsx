import { Icon, type IconProps } from './Icon';

export function MusicNoteIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M9 18L9 5.5L19 3.5L19 16M9 9.5L19 7.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="6.5" cy="18" r="2.5" stroke="currentColor" strokeWidth="2" />
      <circle cx="16.5" cy="16" r="2.5" stroke="currentColor" strokeWidth="2" />
    </Icon>
  );
}

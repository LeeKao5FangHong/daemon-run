import { Icon, type IconProps } from './Icon';

export function CharacterIcon(props: IconProps) {
  return (
    <Icon viewBox="0 0 36 36" {...props}>
      <path
        d="M18 31.5L18 18M18 18C18 12 13.5 9 7.5 9C7.5 15 12 18 18 18M18 15C18 9 22.5 6 28.5 6C28.5 12 24 15 18 15"
        stroke="currentColor"
        strokeWidth={2}
      />
    </Icon>
  );
}

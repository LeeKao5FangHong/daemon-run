import { Icon, type IconProps } from './Icon';

export function BellIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M6 9C6 5.69 8.69 3 12 3C15.31 3 18 5.69 18 9C18 15 20 16 20 17L4 17C4 16 6 15 6 9M10 21L14 21"
        stroke="currentColor"
        strokeWidth="2"
      />
    </Icon>
  );
}

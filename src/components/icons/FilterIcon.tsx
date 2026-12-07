import { Icon, type IconProps } from './Icon';

export function FilterIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M3.59 6L20.4 6M6.59 12L17.4 12M9.59 18L14.4 18"
        stroke="currentColor"
        strokeWidth="2"
      />
    </Icon>
  );
}

import { Icon, type IconProps } from './Icon';

export function EyeOffIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M2.5 8.5C6 14 18 14 21.5 8.5M5.5 11.1L4 13.8M12 12.6L12 15.9M18.5 11.1L20 13.8"
        stroke="currentColor"
        strokeWidth="2"
      />
    </Icon>
  );
}

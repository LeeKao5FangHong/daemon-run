import { Icon, type IconProps } from './Icon';

export function PlusIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 5V19M5 12H19" stroke="currentColor" strokeWidth="2.6" />
    </Icon>
  );
}

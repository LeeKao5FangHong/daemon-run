import { Icon, type IconProps } from './Icon';

export function ArrowDownIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 4V20M5 13L12 20L19 13" stroke="currentColor" strokeWidth="2" />
    </Icon>
  );
}

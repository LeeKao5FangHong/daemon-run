import { Icon, type IconProps } from './Icon';

export function CheckIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 12.5L10 17.5L19 7.5" stroke="currentColor" strokeWidth="2.6" />
    </Icon>
  );
}

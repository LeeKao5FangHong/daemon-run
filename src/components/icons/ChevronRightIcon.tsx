import { Icon, type IconProps } from './Icon';

export function ChevronRightIcon(props: IconProps) {
  return (
    <Icon viewBox="0 0 24 24" {...props}>
      <path d="M9 5L16 12L9 19" stroke="currentColor" strokeWidth={2.5} />
    </Icon>
  );
}

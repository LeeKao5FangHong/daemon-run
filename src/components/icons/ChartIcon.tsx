import { Icon, type IconProps } from './Icon';

export function ChartIcon(props: IconProps) {
  return (
    <Icon viewBox="0 0 36 36" {...props}>
      <path d="M7.5 30L7.5 21M18 30L18 13.5M28.5 30L28.5 6" stroke="currentColor" strokeWidth={2} />
    </Icon>
  );
}

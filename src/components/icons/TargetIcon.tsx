import { Icon, type IconProps } from './Icon';

export function TargetIcon(props: IconProps) {
  return (
    <Icon viewBox="0 0 20 20" {...props}>
      <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth={2} />
      <circle cx="10" cy="10" r="4.17" stroke="currentColor" strokeWidth={2} />
      <circle cx="10" cy="10" r="0.83" stroke="currentColor" strokeWidth={2} />
    </Icon>
  );
}

import { Icon, type IconProps } from './Icon';

export function GridIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <g stroke="currentColor" strokeWidth="2">
        <rect x="4" y="4" width="7" height="7" rx="2" />
        <rect x="13" y="4" width="7" height="7" rx="2" />
        <rect x="4" y="13" width="7" height="7" rx="2" />
        <rect x="13" y="13" width="7" height="7" rx="2" />
      </g>
    </Icon>
  );
}

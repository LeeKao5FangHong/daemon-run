import { Icon, type IconProps } from './Icon';

export function SearchIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="10.36" cy="10.36" r="7.09" stroke="currentColor" strokeWidth="2.2" />
      <path d="M15.81 15.81L20.72 20.72" stroke="currentColor" strokeWidth="2.4" />
    </Icon>
  );
}

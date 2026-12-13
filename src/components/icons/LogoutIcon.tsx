import { Icon, type IconProps } from './Icon';

// Penpot「Icon / Logout」
export function LogoutIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" stroke="currentColor" strokeWidth={2} />
    </Icon>
  );
}

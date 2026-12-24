import { Icon, type IconProps } from './Icon';

// 手機（新裝置登入通知用）
export function PhoneIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="7" y="2.5" width="10" height="19" rx="2.5" stroke="currentColor" strokeWidth="2" />
      <path d="M11 18.5h2" stroke="currentColor" strokeWidth="2" />
    </Icon>
  );
}

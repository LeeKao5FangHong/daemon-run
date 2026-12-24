import { Icon, type IconProps } from './Icon';

// 電腦（新裝置登入通知用）
export function ComputerIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="4.5" width="18" height="12" rx="2" stroke="currentColor" strokeWidth="2" />
      <path d="M8 20h8M12 16.5V20" stroke="currentColor" strokeWidth="2" />
    </Icon>
  );
}

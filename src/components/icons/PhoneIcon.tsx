import { Icon, type IconProps } from './Icon';

// 手機：從手機登入的新裝置通知
export function PhoneIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2"
        stroke="currentColor"
        strokeWidth="2"
      />
    </Icon>
  );
}

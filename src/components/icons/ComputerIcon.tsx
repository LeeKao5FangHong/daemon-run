import { Icon, type IconProps } from './Icon';

// 電腦（螢幕加底座）：從電腦登入的新裝置通知
export function ComputerIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M4 5h16a1 1 0 011 1v9a1 1 0 01-1 1H4a1 1 0 01-1-1V6a1 1 0 011-1zM9 20h6M12 16v4"
        stroke="currentColor"
        strokeWidth="2"
      />
    </Icon>
  );
}

import { Icon, type IconProps } from './Icon';

// 依設計稿 23、27、28 密碼欄的空心鎖頭（Penpot「Icon / Password Lock 密碼」，22 × 22）。
// 實心的 LockIcon 是通知設定用的鎖定標示，兩者不同
export function PasswordLockIcon(props: IconProps) {
  return (
    <Icon viewBox="0 0 22 22" {...props}>
      <rect
        x="4.58"
        y="10.08"
        width="12.83"
        height="9.17"
        rx="2"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path
        d="M7.33 10.08V6.42C7.33 4.39 8.97 2.75 11 2.75C13.03 2.75 14.67 4.39 14.67 6.42V10.08"
        stroke="currentColor"
        strokeWidth="2"
      />
    </Icon>
  );
}

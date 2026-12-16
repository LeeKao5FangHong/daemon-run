import { Icon, type IconProps } from './Icon';

// 暱稱欄的使用者圖示（頭與肩），線條樣式同信封、鎖頭（22 × 22）
export function UserIcon(props: IconProps) {
  return (
    <Icon viewBox="0 0 22 22" {...props}>
      <circle cx="11" cy="7.33" r="3.9" stroke="currentColor" strokeWidth="2" />
      <path
        d="M3.67 19.25C3.67 15.6 6.95 13.6 11 13.6C15.05 13.6 18.33 15.6 18.33 19.25"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </Icon>
  );
}

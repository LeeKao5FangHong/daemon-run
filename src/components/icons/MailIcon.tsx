import { Icon, type IconProps } from './Icon';

// 依設計稿 24_Forgot_Password 信箱欄的信封（Penpot「Icon / Mail 信箱」，22 × 22）
export function MailIcon(props: IconProps) {
  return (
    <Icon viewBox="0 0 22 22" {...props}>
      <rect
        x="2.75"
        y="4.58"
        width="16.5"
        height="12.83"
        rx="2"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path d="M2.75 6.42L11 11.92L19.25 6.42" stroke="currentColor" strokeWidth="2" />
    </Icon>
  );
}

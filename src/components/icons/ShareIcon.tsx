import { Icon, type IconProps } from './Icon';

// 分享：三個圓點以兩條線相連（Penpot「Icon / Share 分享」）
export function ShareIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="18" cy="5" r="2.5" stroke="currentColor" strokeWidth="2" />
      <circle cx="6" cy="12" r="2.5" stroke="currentColor" strokeWidth="2" />
      <circle cx="18" cy="19" r="2.5" stroke="currentColor" strokeWidth="2" />
      <path d="M8.2 13.4L15.8 17.6M15.8 6.4L8.2 10.6" stroke="currentColor" strokeWidth="2" />
    </Icon>
  );
}

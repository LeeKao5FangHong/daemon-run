import { Icon, type IconProps } from './Icon';

// 定位準心（Penpot 33、34）
export function GpsIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M12 5a7 7 0 100 14 7 7 0 000-14zm0 4.8a2.2 2.2 0 100 4.4 2.2 2.2 0 000-4.4zM12 1v4M12 19v4M1 12h4M19 12h4"
        stroke="currentColor"
        strokeWidth={1.5}
      />
    </Icon>
  );
}

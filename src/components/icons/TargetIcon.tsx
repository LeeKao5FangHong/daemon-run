import { Icon, type IconProps } from './Icon';

// 標靶配色：紅白相間的圓，紅心在中間（不跟著文字顏色走）
export function TargetIcon(props: IconProps) {
  return (
    <Icon viewBox="0 0 20 20" {...props}>
      <circle cx="10" cy="10" r="9.5" className="fill-error" />
      <circle cx="10" cy="10" r="6.7" className="fill-surface" />
      <circle cx="10" cy="10" r="4.1" className="fill-error" />
      <circle cx="10" cy="10" r="1.6" className="fill-surface" />
    </Icon>
  );
}

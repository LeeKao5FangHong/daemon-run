import { Icon, type IconProps } from './Icon';

// 實心、尖頭往下的三角形（展開狀態的提示）
export function TriangleDownIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M4.5 8.5H19.5L12 17.5Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </Icon>
  );
}

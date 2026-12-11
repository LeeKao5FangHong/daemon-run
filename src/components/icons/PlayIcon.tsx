import { Icon, type IconProps } from './Icon';

export function PlayIcon(props: IconProps) {
  return (
    <Icon viewBox="0 0 28 28" {...props}>
      <path
        d="M9.33 5.83L22.17 14L9.33 22.17Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth={2}
      />
    </Icon>
  );
}

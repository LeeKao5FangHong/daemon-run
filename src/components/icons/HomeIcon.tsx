import { Icon, type IconProps } from './Icon';

export function HomeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3 11.5 12 4l9 7.5" stroke="currentColor" strokeWidth={2} />
      <path
        d="M5.5 10v9.5a1 1 0 0 0 1 1H10v-5.5h4v5.5h3.5a1 1 0 0 0 1-1V10"
        stroke="currentColor"
        strokeWidth={2}
      />
    </Icon>
  );
}

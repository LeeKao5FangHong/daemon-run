import { Icon, type IconProps } from './Icon';

export function PuzzleIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M3.25 7.75H7.75C7.75 7.25 7.25 6.55 7.25 5.75A2.5 2.5 0 0 1 12.25 5.75C12.25 6.55 11.75 7.25 11.75 7.75H16.25V12.25C16.75 12.25 17.45 11.75 18.25 11.75A2.5 2.5 0 0 1 18.25 16.75C17.45 16.75 16.75 16.25 16.25 16.25V20.75H3.25V16.25C3.75 16.25 4.45 16.75 5.25 16.75A2.5 2.5 0 0 0 5.25 11.75C4.45 11.75 3.75 12.25 3.25 12.25Z"
        stroke="currentColor"
        strokeWidth={2}
      />
    </Icon>
  );
}

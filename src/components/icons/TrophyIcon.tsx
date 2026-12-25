import { Icon, type IconProps } from './Icon';

export function TrophyIcon(props: IconProps) {
  return (
    <Icon {...props}>
      {/* 杯身的底色：預設透明，要上色時設 --trophy-fill */}
      <path d="M8 4h8v5a4 4 0 0 1-8 0z" fill="var(--trophy-fill, none)" />
      <path
        d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 20h8M10 17h4v3h-4z"
        stroke="currentColor"
        strokeWidth="2"
      />
    </Icon>
  );
}

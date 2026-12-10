import { Icon, type IconProps } from './Icon';

// isHighlighted：有新徽章時上色（圓形黃、星星橘、下方緞帶紅）
export function BadgeIcon({
  isHighlighted = false,
  ...props
}: IconProps & { isHighlighted?: boolean }) {
  return (
    <Icon viewBox="0 0 36 36" {...props}>
      {/* 緞帶先畫，上色時才會被圓形蓋住上緣 */}
      <path
        d="M12.75 21L10.5 33L18 28.5L25.5 33L23.25 21"
        fill={isHighlighted ? 'var(--color-error)' : 'none'}
        stroke="currentColor"
        strokeWidth={2}
      />
      <circle
        cx="18"
        cy="13.5"
        r="9"
        fill={isHighlighted ? 'var(--color-yellow)' : 'none'}
        stroke="currentColor"
        strokeWidth={2}
      />
      <path
        d="M18 9.75L19.35 12.45L22.35 12.9L20.25 15L20.7 18L18 16.65L15.3 18L15.75 15L13.65 12.9L16.65 12.45Z"
        fill={isHighlighted ? '#f5922f' : 'none'}
        stroke="currentColor"
        strokeWidth={2}
      />
    </Icon>
  );
}

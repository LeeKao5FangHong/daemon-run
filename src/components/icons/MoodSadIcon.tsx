import { Icon, type IconProps } from './Icon';

export function MoodSadIcon(props: IconProps) {
  return (
    <Icon viewBox="0 0 40 40" {...props}>
      <circle cx="20" cy="20" r="18" className="fill-pink" stroke="currentColor" strokeWidth="2" />
      <circle cx="14" cy="16" r="2.2" className="fill-ink" />
      <circle cx="26" cy="16" r="2.2" className="fill-ink" />
      <path d="M12 29C17.33 23.67 22.67 23.67 28 29" className="stroke-ink" strokeWidth="2.4" />
    </Icon>
  );
}

import { Icon, type IconProps } from './Icon';

export function TrashIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M5.6 7.2L18.39 7.2M9.6 7.2L9.6 5.2L14.39 5.2L14.39 7.2M7.2 7.2L8 19.2L16 19.2L16.79 7.2"
        stroke="currentColor"
        strokeWidth="2.4"
      />
    </Icon>
  );
}

import { Icon, type IconProps } from './Icon';

export function PencilIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M4 20l1-4.5L16.5 4a2.12 2.12 0 013 3L8 18.5 4 20zM14.5 6l3.5 3.5"
        stroke="currentColor"
        strokeWidth="2"
      />
    </Icon>
  );
}

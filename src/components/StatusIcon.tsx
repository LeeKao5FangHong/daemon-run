import { AlertIcon } from './icons/AlertIcon';
import { CheckIcon } from './icons/CheckIcon';
import { PencilIcon } from './icons/PencilIcon';
import { TimeIcon } from './icons/TimeIcon';
import { TrashIcon } from './icons/TrashIcon';

type StatusIconProps = {
  tone: 'warning' | 'delete' | 'success' | 'error' | 'pending' | 'edit';
};

const STATUS = {
  warning: { className: 'bg-error text-white', Glyph: AlertIcon },
  delete: { className: 'bg-rose text-white', Glyph: TrashIcon },
  success: { className: 'bg-lime text-primary', Glyph: CheckIcon },
  error: { className: 'bg-error text-white', Glyph: AlertIcon },
  pending: { className: 'bg-lime text-primary', Glyph: TimeIcon },
  edit: { className: 'bg-sky text-primary', Glyph: PencilIcon },
};

// 純裝飾，意思由旁邊的標題文字表達
export function StatusIcon({ tone }: StatusIconProps) {
  const { className, Glyph } = STATUS[tone];

  return (
    <span
      className={`inline-flex size-15 shrink-0 items-center justify-center rounded-full border-2 border-primary ${className}`}
    >
      <Glyph
        className={`size-8 ${tone === 'pending' ? 'animate-spin motion-reduce:animate-none' : ''}`}
      />
    </span>
  );
}

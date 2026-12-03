import { AlertIcon } from './icons/AlertIcon';
import { CheckIcon } from './icons/CheckIcon';
import { TrashIcon } from './icons/TrashIcon';

type StatusIconProps = {
  tone: 'warning' | 'delete' | 'success' | 'error';
};

const STATUS = {
  warning: { className: 'bg-error text-surface', Glyph: AlertIcon },
  delete: { className: 'bg-rose text-surface', Glyph: TrashIcon },
  success: { className: 'bg-lime text-primary', Glyph: CheckIcon },
  error: { className: 'bg-error text-surface', Glyph: AlertIcon },
};

// 純裝飾，意思由旁邊的標題文字表達
export function StatusIcon({ tone }: StatusIconProps) {
  const { className, Glyph } = STATUS[tone];

  return (
    <span
      className={`inline-flex size-15 shrink-0 items-center justify-center rounded-full border-2 border-primary ${className}`}
    >
      <Glyph className="size-8" />
    </span>
  );
}

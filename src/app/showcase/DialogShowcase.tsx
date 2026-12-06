import { useCallback, useState } from 'react';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { Toast } from '@/components/Toast';
import { zhTW } from '@/locales/zh-TW';

import { ShowcaseSection } from './ShowcaseSection';

const TONES = ['warning', 'delete', 'success', 'error'] as const;

const CONFIRM_VARIANT = {
  warning: 'alert',
  delete: 'danger',
  success: 'primary',
  error: 'alert',
} as const;

export function DialogShowcase() {
  const [openTone, setOpenTone] = useState<(typeof TONES)[number] | null>(null);
  const [toastTone, setToastTone] = useState<'success' | 'error' | null>(null);
  const text = zhTW.showcase.dialog;
  const handleClose = () => setOpenTone(null);
  const handleDismiss = useCallback(() => setToastTone(null), []);

  return (
    <ShowcaseSection title={zhTW.showcase.sections.dialog}>
      <div className="flex flex-wrap gap-3">
        {TONES.map((tone) => (
          <Button key={tone} size="dialog" variant="white" onClick={() => setOpenTone(tone)}>
            {text[tone]}
          </Button>
        ))}
        <Button size="dialog" onClick={() => setToastTone('success')}>
          {text.successToast}
        </Button>
        <Button size="dialog" variant="danger" onClick={() => setToastTone('error')}>
          {text.errorToast}
        </Button>
      </div>
      <Dialog
        isOpen={openTone !== null}
        tone={openTone ?? undefined}
        title={openTone ? text[openTone] : ''}
        description={text.description}
        onClose={handleClose}
      >
        <Button size="dialog" variant="white" onClick={handleClose}>
          {text.cancel}
        </Button>
        <Button
          size="dialog"
          variant={openTone ? CONFIRM_VARIANT[openTone] : 'primary'}
          onClick={handleClose}
        >
          {text.confirm}
        </Button>
      </Dialog>
      <Toast
        message={toastTone ? (toastTone === 'success' ? text.saved : text.failed) : undefined}
        tone={toastTone ?? 'success'}
        onDismiss={handleDismiss}
      />
    </ShowcaseSection>
  );
}

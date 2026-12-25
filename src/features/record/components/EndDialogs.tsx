import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { StopIcon } from '@/components/icons/StopIcon';
import { TimeIcon } from '@/components/icons/TimeIcon';
import { TrashIcon } from '@/components/icons/TrashIcon';
import { zhTW } from '@/locales/zh-TW';

const copy = zhTW.workout;

export type EndStep = 'confirm' | 'short' | 'giveUp';

type EndDialogsProps = {
  step: EndStep | null;
  onClose: () => void;
  onSettle: () => void;
  onAskGiveUp: () => void;
  onGiveUp: () => void;
};

function Badge({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex size-15 shrink-0 items-center justify-center rounded-full border-2 ${className}`}
    >
      {children}
    </span>
  );
}

const muted = (text: string) => <p className="whitespace-pre-line text-muted">{text}</p>;

// 結束流程的三個提示框（Penpot 41 要結束嗎、42 未滿 10 分鐘、43 確定放棄）
export function EndDialogs({ step, onClose, onSettle, onAskGiveUp, onGiveUp }: EndDialogsProps) {
  if (step === 'confirm') {
    return (
      <Dialog
        key="confirm"
        isOpen
        title={copy.endTitle}
        description={muted(copy.endText)}
        icon={
          <Badge className="border-primary bg-lime text-primary">
            <StopIcon className="size-8" />
          </Badge>
        }
        onClose={onClose}
      >
        <Button size="dialog" variant="white" onClick={onClose}>
          {copy.keepMoving}
        </Button>
        <Button size="dialog" onClick={onSettle}>
          {copy.settle}
        </Button>
        <button
          type="button"
          onClick={onAskGiveUp}
          className="focus-ring mt-1 h-11 basis-full cursor-pointer rounded-full text-button text-error"
        >
          {copy.giveUpLink}
        </button>
      </Dialog>
    );
  }

  if (step === 'short') {
    return (
      <Dialog
        key="short"
        isOpen
        title={copy.shortTitle}
        description={muted(copy.shortText)}
        icon={
          <Badge className="border-error bg-error-soft text-error night:border-white night:bg-error night:text-white">
            <TimeIcon className="size-8" />
          </Badge>
        }
        onClose={onClose}
      >
        <Button size="dialog" variant="white" onClick={onClose}>
          {copy.keepRecording}
        </Button>
        <Button size="dialog" variant="danger" onClick={onAskGiveUp}>
          {copy.discard}
        </Button>
      </Dialog>
    );
  }

  if (step === 'giveUp') {
    return (
      <Dialog
        key="giveUp"
        isOpen
        title={copy.giveUpTitle}
        description={muted(copy.giveUpText)}
        icon={
          <Badge className="border-error bg-error-soft text-error night:border-white night:bg-error night:text-white">
            <TrashIcon className="size-8" />
          </Badge>
        }
        onClose={onClose}
      >
        <Button size="dialog" variant="white" onClick={onClose}>
          {zhTW.workout.cancel}
        </Button>
        <Button size="dialog" variant="danger" onClick={onGiveUp}>
          {copy.giveUp}
        </Button>
      </Dialog>
    );
  }

  return null;
}

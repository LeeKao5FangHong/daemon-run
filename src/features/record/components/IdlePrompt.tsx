import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { TimeIcon } from '@/components/icons/TimeIcon';
import { zhTW } from '@/locales/zh-TW';

type IdlePromptProps = {
  isOpen: boolean;
  onContinue: () => void;
  onFinish: () => void;
};

// 閒置 30 分鐘時詢問是否還在運動（FR-REC-10、AC-REC-16）。不回答也照常紀錄，滿 60 分鐘自動結束
export function IdlePrompt({ isOpen, onContinue, onFinish }: IdlePromptProps) {
  const copy = zhTW.workout;
  return (
    <Dialog
      isOpen={isOpen}
      title={copy.idleTitle}
      description={<p className="whitespace-pre-line text-muted">{copy.idleText}</p>}
      icon={
        <span className="inline-flex size-15 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-yellow text-primary">
          <TimeIcon className="size-8" />
        </span>
      }
      onClose={onContinue}
    >
      <Button size="dialog" variant="white" onClick={onFinish}>
        {copy.finish}
      </Button>
      <Button size="dialog" onClick={onContinue}>
        {copy.stillMoving}
      </Button>
    </Dialog>
  );
}

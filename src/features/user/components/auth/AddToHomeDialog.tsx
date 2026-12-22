import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { zhTW } from '@/locales/zh-TW';

type AddToHomeDialogProps = {
  isOpen: boolean;
  onClose: () => void;
};

// 加到主畫面的操作教學（FR-AUTH-13、FR-AUTH-15）；版面照設計稿 31b，iPhone 與其他手機步驟不同
export function AddToHomeDialog({ isOpen, onClose }: AddToHomeDialogProps) {
  const text = zhTW.auth.addToHome;
  const steps = /iPhone|iPad|iPod/.test(navigator.userAgent) ? text.iosSteps : text.otherSteps;

  return (
    <Dialog
      isOpen={isOpen}
      icon={<img src="/apple-touch-icon.png" alt="" className="mb-0.5 size-16 rounded-[18px]" />}
      title={text.title}
      description={
        <div className="-mt-1.5">
          <p className="leading-6">
            {text.description[0]}
            <br />
            {text.description[1]}
          </p>
          <ol className="mt-2 list-inside list-decimal text-left text-small text-muted">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      }
      onClose={onClose}
    >
      <Button size="dialog" onClick={onClose}>
        {text.gotIt}
      </Button>
    </Dialog>
  );
}

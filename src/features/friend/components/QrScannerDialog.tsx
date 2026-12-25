import jsQR from 'jsqr';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { zhTW } from '@/locales/zh-TW';

import { extractUid } from '../uidText';

const text = zhTW.friend.add.scanner;

type QrScannerDialogProps = {
  // 掃到含 UID 的 QR code（加好友連結）時呼叫，視窗由呼叫端關閉
  onScanned: (uid: string) => void;
  onClose: () => void;
};

// 瀏覽器內建的條碼偵測（Chrome、Android 有；沒有的用 jsQR 逐格解碼）
type DetectorLike = { detect: (source: CanvasImageSource) => Promise<Array<{ rawValue: string }>> };
type DetectorConstructor = new (options: { formats: string[] }) => DetectorLike;

async function readFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  detector: DetectorLike | null,
): Promise<string | null> {
  if (detector) {
    const [found] = await detector.detect(video);
    return found?.rawValue ?? null;
  }
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context || video.videoWidth === 0) return null;
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  context.drawImage(video, 0, 0);
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(image.data, image.width, image.height)?.data ?? null;
}

// 掃描 QR code 加好友：開相機（後鏡頭）持續辨識，辨識到的內容含 UID 就交給呼叫端。
// 沒有相機、沒有權限時顯示說明，仍可以手動輸入 UID
export function QrScannerDialog({ onScanned, onClose }: QrScannerDialogProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onScannedRef = useRef(onScanned);
  const [failure, setFailure] = useState<'denied' | 'unsupported'>();

  useEffect(() => {
    onScannedRef.current = onScanned;
  });

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      // 外部系統（相機）不存在，狀態在事件之後才設定
      queueMicrotask(() => setFailure('unsupported'));
      return undefined;
    }
    let isStopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const Detector = (window as unknown as { BarcodeDetector?: DetectorConstructor })
      .BarcodeDetector;
    const detector = Detector ? new Detector({ formats: ['qr_code'] }) : null;

    async function loop() {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (isStopped || !video || !canvas) return;
      try {
        const raw = await readFrame(video, canvas, detector);
        const uid = raw ? extractUid(raw) : null;
        if (uid) {
          isStopped = true;
          onScannedRef.current(uid);
          return;
        }
      } catch {
        // 這一格辨識失敗就等下一格
      }
      timer = setTimeout(() => void loop(), 250);
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then(async (media) => {
        if (isStopped) {
          media.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = media;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = media;
        await video.play();
        void loop();
      })
      .catch(() => setFailure('denied'));

    return () => {
      isStopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  return (
    <Dialog
      isOpen
      title={text.title}
      isTitleFirst
      description={failure ? text[failure] : text.hint}
      onClose={onClose}
    >
      {!failure && (
        <div className="relative aspect-square w-full overflow-hidden rounded-card bg-black">
          <video ref={videoRef} muted playsInline className="size-full object-cover" />
          <canvas ref={canvasRef} className="hidden" />
        </div>
      )}
      <Button size="dialog" variant="white" onClick={onClose}>
        {text.close}
      </Button>
    </Dialog>
  );
}

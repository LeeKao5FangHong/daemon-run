import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { QrScannerDialog } from './QrScannerDialog';

const text = zhTW.friend.add.scanner;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'mediaDevices');
});

function stubCamera(getUserMedia: () => Promise<MediaStream>) {
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
}

describe('QrScannerDialog', () => {
  it('沒有相機的裝置：說明改用手動輸入', async () => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined });
    render(<QrScannerDialog onScanned={() => undefined} onClose={() => undefined} />);
    expect(await screen.findByText(text.unsupported)).toBeInTheDocument();
  });

  it('不允許相機權限：說明可以允許權限或手動輸入', async () => {
    stubCamera(() => Promise.reject(new DOMException('denied', 'NotAllowedError')));
    render(<QrScannerDialog onScanned={() => undefined} onClose={() => undefined} />);
    expect(await screen.findByText(text.denied)).toBeInTheDocument();
  });

  it('掃到加好友連結：只把 UID 交給呼叫端，並關掉相機', async () => {
    const stop = vi.fn();
    stubCamera(() => Promise.resolve({ getTracks: () => [{ stop }] } as unknown as MediaStream));
    class FakeDetector {
      detect = () => Promise.resolve([{ rawValue: 'https://app.test/friends/add?uid=428153907' }]);
    }
    vi.stubGlobal('BarcodeDetector', FakeDetector);
    const onScanned = vi.fn();
    const { unmount } = render(<QrScannerDialog onScanned={onScanned} onClose={() => undefined} />);
    await waitFor(() => expect(onScanned).toHaveBeenCalledWith('428153907'));
    unmount();
    expect(stop).toHaveBeenCalled();
  });

  it('掃到不含 UID 的 QR code：不回呼，繼續掃', async () => {
    stubCamera(() =>
      Promise.resolve({ getTracks: () => [{ stop: () => undefined }] } as unknown as MediaStream),
    );
    class FakeDetector {
      detect = vi.fn(() => Promise.resolve([{ rawValue: 'https://example.com' }]));
    }
    vi.stubGlobal('BarcodeDetector', FakeDetector);
    const onScanned = vi.fn();
    render(<QrScannerDialog onScanned={onScanned} onClose={() => undefined} />);
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(onScanned).not.toHaveBeenCalled();
  });
});

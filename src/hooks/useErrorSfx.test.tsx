import { act, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';

import { ErrorToastHost } from '@/components/ErrorToastHost';
import { TextField } from '@/components/TextField';
import { dismissErrorToast } from '@/lib/errorToastStore';
import { flushAudio, installFakeAudio, uninstallFakeAudio } from '@/test/fakeAudio';

afterEach(() => {
  uninstallFakeAudio();
  dismissErrorToast();
});

function Fields({ hasErrors }: { hasErrors: boolean }) {
  return (
    <>
      <TextField label="體重（kg）" error={hasErrors ? '請輸入 20–200 kg' : undefined} />
      <TextField label="身高（cm）" error={hasErrors ? '請輸入 100–250 cm' : undefined} />
      <ErrorToastHost />
    </>
  );
}

it('AC-SND-10 體重與身高同時出錯時都顯示文字，錯誤音效只播一次', async () => {
  const audio = installFakeAudio();
  const { rerender } = render(<Fields hasErrors={false} />);
  await act(flushAudio);
  expect(audio.sources).toHaveLength(0);

  rerender(<Fields hasErrors />);
  await act(flushAudio);

  expect(screen.getByLabelText('體重（kg）')).toHaveAccessibleDescription(/20–200 kg/);
  expect(screen.getByLabelText('身高（cm）')).toHaveAccessibleDescription(/100–250 cm/);
  // 上方的小提示是同一個錯誤，也不會再播一次
  expect(audio.played('error')).toHaveLength(1);
});

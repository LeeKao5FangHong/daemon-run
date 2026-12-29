import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Mascot } from '@/components/Mascot';

import { resetSampleCharacter } from '../api.sample';
import { CharacterLookProvider } from './CharacterLookProvider';

const auth = vi.hoisted(() => ({
  current: {
    status: 'signedIn',
    user: { hasProfile: true, hasPassword: true, googleLinked: false },
  } as {
    status: string;
    user: { id?: string; hasProfile: boolean; hasPassword: true; googleLinked: false } | null;
  },
}));

vi.mock('@/features/user', () => ({ useAuth: () => auth.current }));

function renderMascot() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <CharacterLookProvider>
        <Mascot />
        <Mascot pose="fall" />
      </CharacterLookProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  resetSampleCharacter({
    look: {
      colorId: 'sky',
      faceId: null,
      hatId: 'cap',
      accessoryId: null,
      sockId: null,
      specialId: null,
      updatedAt: 0,
    },
    ownedAccessoryIds: ['cap'],
    ownedColorIds: ['default', 'sky'],
  });
});

afterEach(cleanup);

describe('CharacterLookProvider', () => {
  it('AC-CHAR-09：登入後所有吉祥物畫面都套用已儲存的造型', async () => {
    auth.current = {
      status: 'signedIn',
      user: { hasProfile: true, hasPassword: true, googleLinked: false },
    };
    renderMascot();
    await waitFor(() =>
      expect(screen.getAllByTestId('mascot')[0]).toHaveAttribute('data-hat', 'cap'),
    );
    for (const mascot of screen.getAllByTestId('mascot')) {
      expect(mascot).toHaveAttribute('data-color', '#BFE3FC');
    }
  });

  it('AC-CHAR-10：沒有該姿勢配件圖的姿勢（跌倒）沒有帽子圖，登入前是預設外觀', async () => {
    auth.current = { status: 'signedOut', user: null };
    renderMascot();
    const [stand, fall] = screen.getAllByTestId('mascot');
    expect(stand).toHaveAttribute('data-color', '#D4F4B0');
    expect(stand).toHaveAttribute('data-hat', '');
    expect(fall.innerHTML).not.toContain('mascot-bob');
  });

  it('AC-CHAR-09：造型跟著帳號，登出再登入一樣，別的帳號看不到', async () => {
    const hat = () => screen.getAllByTestId('mascot')[0];
    const signInAs = async (id: string, expected: string) => {
      auth.current = {
        status: 'signedIn',
        user: { id, hasProfile: true, hasPassword: true, googleLinked: false },
      };
      renderMascot();
      await waitFor(() => expect(hat()).toHaveAttribute('data-hat', expected));
      cleanup();
    };

    await signInAs('user-a', 'cap');
    await signInAs('user-b', '');
    await signInAs('user-a', 'cap');
    auth.current = { status: 'signedOut', user: null };
    renderMascot();
  });
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { resetSampleCharacter } from '@/features/character/api.sample';
import { zhTW } from '@/locales/zh-TW';

import { friendApi } from '../api';
import { resetFriendSample, setFriendSampleOwner } from '../api.sample';
import { MyDetailPage } from './MyDetailPage';

const text = zhTW.friend;

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <MyDetailPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  setFriendSampleOwner(undefined);
  resetSampleCharacter();
  resetFriendSample();
});

afterEach(cleanup);

describe('自己的詳細頁', () => {
  it('只關閉角色展示：展示區仍在', async () => {
    const display = await friendApi.getMyDisplay();
    await friendApi.saveMyDisplay({
      ...display,
      items: display.items.map((item) =>
        item.key === 'character' ? { ...item, visible: false } : item,
      ),
    });
    renderPage();
    expect(await screen.findByRole('button', { name: text.list.editMine })).toBeInTheDocument();
    expect(screen.getByTestId('character-stage')).toBeInTheDocument();
  });

  it('預設列出設為顯示的項目', async () => {
    renderPage();
    expect(await screen.findByRole('button', { name: text.list.editMine })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThan(0);
  });

  it('所有項目都關閉：展示區仍在，下方卡片只有頭像、名稱與編輯鈕，沒有項目清單', async () => {
    const display = await friendApi.getMyDisplay();
    await friendApi.saveMyDisplay({
      ...display,
      items: display.items.map((item) => ({ ...item, visible: false })),
    });

    renderPage();

    expect(await screen.findByRole('button', { name: text.list.editMine })).toBeInTheDocument();
    expect(screen.getByTestId('character-stage')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('list')).not.toBeInTheDocument());
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });
});

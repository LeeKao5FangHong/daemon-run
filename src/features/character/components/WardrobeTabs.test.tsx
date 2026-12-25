import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { zhTW } from '@/locales/zh-TW';

import { WardrobeTabs } from './WardrobeTabs';

const text = zhTW.character.wardrobe;

function renderTabs(isMobile: boolean, tab: 'color' | 'sock' = 'color') {
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches: isMobile && query.includes('max-width'),
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
  return render(<WardrobeTabs tab={tab} onChange={() => undefined} panelId="panel" />);
}

const tabNames = () => screen.getAllByRole('tab').map((node) => node.textContent);

describe('衣櫃分頁（襪子）', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('手機版第一頁三個分頁，按右箭頭到第二頁（配件、襪子、特殊），再按左箭頭回來', async () => {
    renderTabs(true);
    expect(tabNames()).toEqual([text.tabs.color, text.tabs.face, text.tabs.hat]);
    expect(screen.getByRole('button', { name: text.prevTabs })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: text.nextTabs }));
    expect(tabNames()).toEqual([text.tabs.accessory, text.tabs.sock, text.tabs.special]);
    expect(screen.getByRole('button', { name: text.nextTabs })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: text.prevTabs }));
    expect(tabNames()).toHaveLength(3);
  });

  it('目前分頁是襪子時直接顯示第二頁', () => {
    renderTabs(true, 'sock');
    expect(tabNames()).toEqual([text.tabs.accessory, text.tabs.sock, text.tabs.special]);
  });

  it('電腦版六個分頁都顯示，沒有箭頭', () => {
    renderTabs(false);
    expect(tabNames()).toHaveLength(6);
    expect(screen.queryByRole('button', { name: text.nextTabs })).not.toBeInTheDocument();
  });
});

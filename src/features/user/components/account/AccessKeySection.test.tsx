import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';

import { ApiError } from '@/lib/apiError';
import type { AccessKey } from '@/types/api/accessKeys';

import { accessKeysApi } from '../../accessKeysApi';
import { userApi } from '../../api';
import { AccessKeySection } from './AccessKeySection';

afterEach(() => {
  vi.restoreAllMocks();
});

const KEY: AccessKey = {
  id: '6f1c2a4e-8b7d-4c3a-9e2f-1a2b3c4d5e6f',
  name: '筆電 MCP',
  prefix: 'drk_AbCdEf',
  createdAt: Date.UTC(2026, 11, 1),
  expiresAt: null,
  lastUsedAt: null,
  scopes: ['records', 'trends', 'tags'],
};

function renderSection(keys: AccessKey[] = [KEY]) {
  vi.spyOn(userApi, 'getProfile').mockRejectedValue(new Error('not needed'));
  vi.spyOn(accessKeysApi, 'list').mockResolvedValue(keys);
  const onError = vi.fn();
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <AccessKeySection onError={onError} />
    </QueryClientProvider>,
  );
  return { onError };
}

it('列表只顯示名稱、前綴、建立、到期與最後使用，不顯示金鑰本身', async () => {
  renderSection();

  expect(await screen.findByText('筆電 MCP')).toBeInTheDocument();
  expect(screen.getByText('drk_AbCdEf…')).toBeInTheDocument();
  expect(screen.getByText(/不過期/)).toBeInTheDocument();
  expect(screen.getByText(/尚未使用/)).toBeInTheDocument();
});

it('沒有金鑰時顯示空狀態', async () => {
  renderSection([]);

  expect(await screen.findByText('還沒有金鑰')).toBeInTheDocument();
});

it('建立：先輸入密碼，預設 90 天，成功後顯示一次明文，關閉後就看不到', async () => {
  const user = userEvent.setup();
  renderSection([]);
  const create = vi
    .spyOn(accessKeysApi, 'create')
    .mockResolvedValue({ key: 'drk_secret-plaintext', item: KEY });
  await screen.findByText('還沒有金鑰');

  await user.type(screen.getByLabelText('金鑰名稱'), ' 筆電 MCP ');
  await user.click(screen.getByRole('button', { name: '建立金鑰' }));
  // 還沒輸入密碼前不會送出
  expect(create).not.toHaveBeenCalled();
  await user.type(await screen.findByLabelText('密碼'), 'pass1234');
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: '建立金鑰' }));

  await waitFor(() =>
    expect(create).toHaveBeenCalledWith({
      name: '筆電 MCP',
      expiresInDays: 90,
      password: 'pass1234',
      scopes: ['records', 'trends', 'tags'],
    }),
  );
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByDisplayValue('drk_secret-plaintext')).toBeInTheDocument();

  // 複製鈕在輸入欄位裡，視窗底下只剩「我已存好」
  expect(within(dialog).getAllByRole('button', { name: '複製' })).toHaveLength(1);
  await user.click(within(dialog).getByRole('button', { name: '複製' }));
  expect(await navigator.clipboard.readText()).toBe('drk_secret-plaintext');

  await user.click(within(dialog).getByRole('button', { name: '我已存好' }));
  expect(screen.queryByDisplayValue('drk_secret-plaintext')).not.toBeInTheDocument();
});

it('密碼錯誤時標在密碼欄，視窗不關也不顯示金鑰', async () => {
  const user = userEvent.setup();
  renderSection([]);
  vi.spyOn(accessKeysApi, 'create').mockRejectedValue(new ApiError(401, 'invalid_password'));
  await screen.findByText('還沒有金鑰');

  await user.type(screen.getByLabelText('金鑰名稱'), 'x');
  await user.click(screen.getByRole('button', { name: '建立金鑰' }));
  await user.type(await screen.findByLabelText('密碼'), 'wrong-pass');
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: '建立金鑰' }));

  expect(await screen.findByText('密碼錯誤')).toBeInTheDocument();
  expect(screen.queryByLabelText('金鑰')).not.toBeInTheDocument();
});

it('預設勾選全部範圍，取消勾選後只送出剩下的', async () => {
  const user = userEvent.setup();
  renderSection([]);
  const create = vi
    .spyOn(accessKeysApi, 'create')
    .mockResolvedValue({ key: 'drk_secret-plaintext', item: KEY });
  await screen.findByText('還沒有金鑰');

  expect(screen.getByRole('checkbox', { name: /運動紀錄/ })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: '趨勢統計' })).toBeChecked();
  expect(screen.getByRole('checkbox', { name: '標籤' })).toBeChecked();

  await user.click(screen.getByRole('checkbox', { name: /運動紀錄/ }));
  await user.type(screen.getByLabelText('金鑰名稱'), '統計用');
  await user.click(screen.getByRole('button', { name: '建立金鑰' }));
  await user.type(await screen.findByLabelText('密碼'), 'pass1234');
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: '建立金鑰' }));

  await waitFor(() =>
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ scopes: ['trends', 'tags'] })),
  );
});

it('一項範圍都沒勾時提示，不會要求輸入密碼', async () => {
  const user = userEvent.setup();
  renderSection([]);
  const create = vi.spyOn(accessKeysApi, 'create');
  await screen.findByText('還沒有金鑰');

  for (const name of [/運動紀錄/, '趨勢統計', '標籤']) {
    await user.click(screen.getByRole('checkbox', { name }));
  }
  await user.type(screen.getByLabelText('金鑰名稱'), 'x');
  await user.click(screen.getByRole('button', { name: '建立金鑰' }));

  expect(await screen.findByText('至少要選一項範圍')).toBeInTheDocument();
  expect(screen.queryByLabelText('密碼')).not.toBeInTheDocument();
  expect(create).not.toHaveBeenCalled();
});

it('列表顯示每把金鑰的範圍', async () => {
  renderSection([{ ...KEY, scopes: ['records', 'tags'] }]);

  expect(await screen.findByText('範圍：運動紀錄、標籤')).toBeInTheDocument();
});

it('使用紀錄預設收合；展開才讀，顯示時間、路徑、結果與來源', async () => {
  const user = userEvent.setup();
  renderSection([KEY]);
  const listLogs = vi.spyOn(accessKeysApi, 'listLogs').mockResolvedValue([
    {
      at: Date.UTC(2026, 11, 25, 6, 3, 9),
      method: 'GET',
      path: '/tags',
      status: 200,
      ipHint: '203.0.113.x',
    },
    {
      at: Date.UTC(2026, 11, 25, 6, 0, 0),
      method: 'POST',
      path: '/tags',
      status: 403,
      ipHint: null,
    },
  ]);
  await screen.findByText('筆電 MCP');
  expect(listLogs).not.toHaveBeenCalled();

  await user.click(screen.getByRole('button', { name: '金鑰 筆電 MCP 的使用紀錄' }));

  // 展開後提示文字分成兩段：說明不換行，警告粗體
  expect(
    await screen.findByText('最近 100 次呼叫，只記時間、路徑與結果，不記內容。'),
  ).toBeInTheDocument();
  expect(screen.getByText('看到不是你的呼叫，請撤銷這把金鑰。')).toHaveClass('font-bold');
  // 撤銷鈕和使用紀錄在不同層：使用紀錄展開不會改變撤銷鈕所在那一列的高度
  const revoke = screen.getByRole('button', { name: '撤銷金鑰 筆電 MCP' });
  // 方法粗體、路徑一般字重
  const getMethod = await screen.findByText('GET');
  expect(getMethod).toHaveClass('font-bold');
  expect(revoke.parentElement).not.toContainElement(getMethod);
  expect(screen.getAllByText('/tags')).toHaveLength(2);
  // 成功綠字、失敗紅字
  expect(screen.getByText('成功（200）')).toHaveClass('text-green-deep');
  expect(screen.getByText('被擋下（403）')).toHaveClass('text-error');
  expect(screen.getByText('203.0.113.x')).toBeInTheDocument();
  expect(screen.getByText('POST')).toHaveClass('font-bold');
  expect(screen.getByText('被擋下（403）')).toBeInTheDocument();
  expect(listLogs).toHaveBeenCalledWith(KEY.id);

  await user.click(screen.getByRole('button', { name: '金鑰 筆電 MCP 的使用紀錄' }));
  expect(screen.getByRole('button', { name: '金鑰 筆電 MCP 的使用紀錄' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
});

it('沒有使用紀錄時顯示空狀態', async () => {
  const user = userEvent.setup();
  renderSection([KEY]);
  vi.spyOn(accessKeysApi, 'listLogs').mockResolvedValueOnce([]);
  await screen.findByText('筆電 MCP');

  await user.click(screen.getByRole('button', { name: '金鑰 筆電 MCP 的使用紀錄' }));
  expect(await screen.findByText('還沒有使用紀錄')).toBeInTheDocument();
});

it('讀取使用紀錄失敗時提示', async () => {
  const user = userEvent.setup();
  renderSection([KEY]);
  vi.spyOn(accessKeysApi, 'listLogs').mockRejectedValue(new Error('boom'));
  await screen.findByText('筆電 MCP');

  await user.click(screen.getByRole('button', { name: '金鑰 筆電 MCP 的使用紀錄' }));

  expect(await screen.findByText('讀取使用紀錄失敗，請稍後再試')).toBeInTheDocument();
});

it('名稱空白不送出', async () => {
  const user = userEvent.setup();
  renderSection([]);
  const create = vi.spyOn(accessKeysApi, 'create');
  await screen.findByText('還沒有金鑰');

  await user.click(screen.getByRole('button', { name: '建立金鑰' }));

  expect(create).not.toHaveBeenCalled();
  expect(await screen.findByText('請輸入金鑰名稱')).toBeInTheDocument();
});

it('達到上限時提示先撤銷', async () => {
  const user = userEvent.setup();
  const { onError } = renderSection([]);
  vi.spyOn(accessKeysApi, 'create').mockRejectedValue(
    new ApiError(409, 'access_key_limit_reached'),
  );
  await screen.findByText('還沒有金鑰');

  await user.type(screen.getByLabelText('金鑰名稱'), 'x');
  await user.click(screen.getByRole('button', { name: '建立金鑰' }));
  await user.type(await screen.findByLabelText('密碼'), 'pass1234');
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: '建立金鑰' }));

  await waitFor(() =>
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('最多只能有 10 把')),
  );
});

it('撤銷要先確認，確認後呼叫 API', async () => {
  const user = userEvent.setup();
  renderSection();
  const revoke = vi.spyOn(accessKeysApi, 'revoke').mockResolvedValue(undefined);

  await user.click(await screen.findByRole('button', { name: '撤銷金鑰 筆電 MCP' }));
  expect(revoke).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: '確認撤銷' }));

  await waitFor(() => expect(revoke).toHaveBeenCalledWith(KEY.id));
});

it('選「不過期」時顯示紅字警告，改回有期限就消失', async () => {
  const user = userEvent.setup();
  renderSection([]);
  await screen.findByText('還沒有金鑰');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: /有效期限/ }));
  await user.click(screen.getByRole('button', { name: '不過期' }));
  expect(screen.getByRole('alert')).toHaveTextContent('不過期的金鑰一旦外洩');

  await user.click(screen.getByRole('button', { name: /有效期限/ }));
  await user.click(screen.getByRole('button', { name: '30 天' }));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

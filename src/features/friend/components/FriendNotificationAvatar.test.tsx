import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Friend } from '@/types/api/friends';

import { friendApi } from '../api';
import { FriendNotificationAvatar } from './FriendNotificationAvatar';

// 只看傳進頭像的造型
vi.mock('./FriendAvatar', () => ({
  FriendAvatar: ({ look }: { look: { colorId: string } }) => (
    <i data-testid="look">{look.colorId}</i>
  ),
}));

const snapshot = {
  colorId: 'default',
  faceId: null,
  hatId: null,
  accessoryId: null,
  sockId: null,
  specialId: null,
};
const worn = { ...snapshot, colorId: 'blue' };

async function setup(friends: Friend[]) {
  vi.spyOn(friendApi, 'listFriends').mockResolvedValue(friends);
}

const base = async () => (await friendApi.listFriends())[0]!;

function mount(props: { friendId?: string; body?: string }) {
  const client = new QueryClient();
  return render(
    <QueryClientProvider client={client}>
      <FriendNotificationAvatar look={snapshot} {...props} />
    </QueryClientProvider>,
  );
}

const lookOf = (view: ReturnType<typeof mount>) =>
  within(view.container).getByTestId('look').textContent;

afterEach(cleanup);

describe('FriendNotificationAvatar', () => {
  it('有好友 id 時用好友清單裡目前的造型，找不到才用通知當下的', async () => {
    const friend = { ...(await base()), id: 'f1', name: '小明', remark: null, look: worn };
    await setup([friend]);
    const withId = mount({ friendId: 'f1' });
    await waitFor(() => expect(lookOf(withId)).toBe('blue'));
    expect(lookOf(mount({ friendId: 'other' }))).toBe('default');
  });

  it('舊通知沒有 id 時，用內文開頭的名稱或備註對應好友，取最長的相符者', async () => {
    const first = await base();
    const short = { ...first, id: 'f1', name: '小明', remark: null, look: snapshot };
    const long = { ...first, id: 'f2', name: '小明明', remark: null, look: worn };
    const remarked = { ...first, id: 'f3', name: '阿華', remark: '老闆', look: worn };
    await setup([short, long, remarked]);
    const byName = mount({ body: '小明明提醒你去運動！' });
    await waitFor(() => expect(lookOf(byName)).toBe('blue'));
    const byRemark = mount({ body: '老闆 想加你為好友' });
    await waitFor(() => expect(lookOf(byRemark)).toBe('blue'));
    expect(lookOf(mount({ body: '路人提醒你去運動！' }))).toBe('default');
  });
});

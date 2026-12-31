import { afterEach, expect, it, vi } from 'vitest';

import { consentApi } from './consentApi';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('FR-CONS-04 送出文件與版本，回傳還需要同意的條款', async () => {
  const fetchMock = vi.fn(async () => Response.json({ pendingConsents: ['location'] }));
  vi.stubGlobal('fetch', fetchMock);

  const consents = [{ document: 'terms' as const, version: '2027-01-01' }];
  await expect(consentApi.agree(consents)).resolves.toEqual({ pendingConsents: ['location'] });

  expect(fetchMock).toHaveBeenCalledWith(
    '/api/v1/me/consents',
    expect.objectContaining({ method: 'POST', body: JSON.stringify({ consents }) }),
  );
});

it('AC-CONS-10 版本過期時丟出 terms_outdated', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ error: { code: 'terms_outdated' } }, { status: 409 })),
  );
  await expect(
    consentApi.agree([{ document: 'terms', version: '2020-01-01' }]),
  ).rejects.toMatchObject({ code: 'terms_outdated' });
});

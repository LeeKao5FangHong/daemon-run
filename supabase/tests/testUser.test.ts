import { describe, expect, it } from 'vitest';

import { createAdminClient, createTestUser } from './helpers/testUser.ts';

describe('test user helper', () => {
  it('test user helper creates and deletes an isolated account', async () => {
    const user = await createTestUser();

    const { data, error } = await user.client.auth.getUser();
    expect(error).toBeNull();
    expect(data.user?.id).toBe(user.id);
    expect(data.user?.email).toBe(user.email);

    await user.cleanup();

    const admin = createAdminClient();
    const afterCleanup = await admin.auth.admin.getUserById(user.id);
    expect(afterCleanup.data.user).toBeNull();
  });
});

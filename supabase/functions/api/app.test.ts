import { describe, expect, it } from 'vitest';

import { createApp } from './app.ts';

describe('api app', () => {
  it('serves an OpenAPI 3.1 document generated from src/types/api', async () => {
    const response = await createApp().request('/api/v1/openapi.json');

    expect(response.status).toBe(200);
    const document = (await response.json()) as {
      openapi: string;
      components: { schemas: Record<string, { properties?: Record<string, unknown> }> };
    };
    expect(document.openapi).toMatch(/^3\.1\./);
    expect(document.components.schemas.ErrorResponse?.properties).toHaveProperty('error');
  });
});

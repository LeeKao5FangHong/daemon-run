import { describe, expect, it } from 'vitest';

import { ApiError, fromFunctionResponse, toApiError } from './apiError';

describe('toApiError', () => {
  it('maps a PostgREST "no rows" error to not_found 404', () => {
    const error = toApiError({
      code: 'PGRST116',
      message: 'JSON object requested, multiple (or no) rows returned',
    });

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(404);
    expect(error.code).toBe('not_found');
    expect(error.messageKey).toBe('errors.not_found');
  });

  it('maps a permission error to forbidden 403', () => {
    const error = toApiError({ code: '42501', message: 'permission denied for table activities' });

    expect(error.status).toBe(403);
    expect(error.code).toBe('forbidden');
  });

  it('maps an auth error with status 401 to unauthorized', () => {
    const error = toApiError({ name: 'AuthApiError', status: 401, message: 'Invalid JWT' });

    expect(error.status).toBe(401);
    expect(error.code).toBe('unauthorized');
  });

  it('maps a failed fetch to a network error with status 0', () => {
    const error = toApiError(new TypeError('Failed to fetch'));

    expect(error.status).toBe(0);
    expect(error.code).toBe('network');
  });

  it('returns the same ApiError unchanged', () => {
    const original = new ApiError(409, 'conflict');

    expect(toApiError(original)).toBe(original);
  });

  it('maps anything else to unknown 500 without exposing the original message', () => {
    const error = toApiError({ code: 'XX000', message: 'internal details' });

    expect(error.status).toBe(500);
    expect(error.code).toBe('unknown');
    expect(error.messageKey).toBe('errors.unknown');
  });
});

describe('fromFunctionResponse', () => {
  it('reads the endpoint error code and HTTP status from the response body', async () => {
    const response = new Response(JSON.stringify({ error: { code: 'duration_too_short' } }), {
      status: 422,
    });

    const error = await fromFunctionResponse(response);

    expect(error.status).toBe(422);
    expect(error.code).toBe('duration_too_short');
    expect(error.messageKey).toBe('errors.duration_too_short');
  });

  it('falls back to unknown when the body is not the endpoint error format', async () => {
    const response = new Response('Internal Server Error', { status: 500 });

    const error = await fromFunctionResponse(response);

    expect(error.status).toBe(500);
    expect(error.code).toBe('unknown');
  });

  it('AC-AUTH-15 驗證碼錯誤時帶出剩餘次數', async () => {
    const response = new Response(
      JSON.stringify({ error: { code: 'code_invalid', remainingAttempts: 2 } }),
      { status: 400 },
    );

    const error = await fromFunctionResponse(response);

    expect(error.code).toBe('code_invalid');
    expect(error.remainingAttempts).toBe(2);
  });

  it('其他錯誤不帶剩餘次數', async () => {
    const response = new Response(
      JSON.stringify({ error: { code: 'code_expired', remainingAttempts: 2 } }),
      { status: 400 },
    );

    const error = await fromFunctionResponse(response);

    expect(error.code).toBe('code_expired');
    expect(error.remainingAttempts).toBeUndefined();
  });
});

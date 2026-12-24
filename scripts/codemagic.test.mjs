import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  API_BASE,
  CodemagicError,
  createClient,
  isCodemagicHost,
  listWorkflowIds,
  pickApp,
  readEnvValue,
  safeFileName,
  waitForBuild,
} from './codemagic.mjs';

const TOKEN = 'secret-token-value';

/** 依序回傳 responses，並記下每次呼叫的 url 與 init */
function fakeFetch(responses) {
  const calls = [];
  const impl = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  return { impl, calls };
}

const json = (status, body) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

describe('codemagic script helpers', () => {
  it('reads a value from KEY=value text, with or without quotes', () => {
    const text = '# comment\nOTHER=1\nCODEMAGIC_API_TOKEN="abc def"\nCODEMAGIC_APP_ID=app1\n';
    expect(readEnvValue(text, 'CODEMAGIC_API_TOKEN')).toBe('abc def');
    expect(readEnvValue(text, 'CODEMAGIC_APP_ID')).toBe('app1');
    expect(readEnvValue(text, 'MISSING')).toBeUndefined();
  });

  it('lists the workflow ids defined in codemagic.yaml', () => {
    const yaml = readFileSync(path.join(import.meta.dirname, '..', 'codemagic.yaml'), 'utf8');
    expect(listWorkflowIds(yaml)).toEqual(['ios-unsigned', 'ios-testflight', 'android-dev']);
  });

  it('picks the daemon-run app, or the only active app, and gives up when ambiguous', () => {
    const named = { id: 'a', name: 'daemon-run', archived: false };
    const other = { id: 'b', name: 'other', archived: false };
    const archived = { id: 'c', name: 'daemon-run', archived: true };
    expect(pickApp([other, named, archived])).toBe(named);
    expect(pickApp([other, archived])).toBe(other);
    expect(pickApp([other, { ...other, id: 'd' }])).toBeUndefined();
  });

  it('keeps artifact names inside the download folder', () => {
    expect(safeFileName('../../evil.ipa')).toBe('evil.ipa');
    expect(safeFileName('dir\\app-debug.apk')).toBe('app-debug.apk');
    expect(safeFileName('..')).toBe('artifact');
    expect(safeFileName('a:b?.log')).toBe('a_b_.log');
  });

  it('treats only https codemagic.io hosts as Codemagic', () => {
    expect(isCodemagicHost('https://codemagic.io/api/v3/builds/1')).toBe(true);
    expect(isCodemagicHost('https://api.codemagic.io/artifacts/x')).toBe(true);
    expect(isCodemagicHost('https://storage.googleapis.com/x')).toBe(false);
    expect(isCodemagicHost('https://codemagic.io.evil.example/x')).toBe(false);
    expect(isCodemagicHost('http://codemagic.io/x')).toBe(false);
  });
});

describe('codemagic API client', () => {
  it('starts a build with the workflow key, branch and remote access off', async () => {
    const { impl, calls } = fakeFetch([json(202, { data: { id: 'build1' } })]);
    const client = createClient({ token: TOKEN, fetchImpl: impl });

    const buildId = await client.startBuild('app1', {
      workflowId: 'ios-unsigned',
      branch: 'chore/241',
    });

    expect(buildId).toBe('build1');
    expect(calls[0].url).toBe(`${API_BASE}/apps/app1/builds`);
    expect(calls[0].init.method).toBe('POST');
    expect(calls[0].init.headers['x-auth-token']).toBe(TOKEN);
    expect(JSON.parse(calls[0].init.body)).toEqual({
      workflow_id: 'ios-unsigned',
      branch: 'chore/241',
      ssh_access_enabled: false,
    });
  });

  it('explains a rejected token without including the token', async () => {
    const { impl } = fakeFetch([json(401, { status_code: 401, detail: 'Unauthorized' })]);
    const client = createClient({ token: TOKEN, fetchImpl: impl });

    const error = await client.getBuild('build1').catch((e) => e);

    expect(error).toBeInstanceOf(CodemagicError);
    expect(error.status).toBe(401);
    expect(error.message).toContain('.env.codemagic.local');
    expect(error.message).not.toContain(TOKEN);
  });

  it('reports a cancel of a finished build (409) as not canceled', async () => {
    const { impl } = fakeFetch([json(409, { detail: 'Build already finished' })]);
    const client = createClient({ token: TOKEN, fetchImpl: impl });
    await expect(client.cancelBuild('build1')).resolves.toBe(false);
  });

  describe('download', () => {
    let dir;
    afterEach(() => rmSync(dir, { force: true, recursive: true }));

    it('follows redirects itself and sends the token only to codemagic.io', async () => {
      dir = mkdtempSync(path.join(tmpdir(), 'codemagic-test-'));
      const { impl, calls } = fakeFetch([
        new Response(null, {
          status: 302,
          headers: { location: 'https://storage.example.com/signed?x=1' },
        }),
        new Response('ipa-bytes', { status: 200 }),
      ]);
      const client = createClient({ token: TOKEN, fetchImpl: impl });
      const file = path.join(dir, 'app.ipa');

      await client.download('https://api.codemagic.io/artifacts/a/b/app.ipa', file);

      expect(readFileSync(file, 'utf8')).toBe('ipa-bytes');
      expect(calls.map((c) => c.init.redirect)).toEqual(['manual', 'manual']);
      expect(calls[0].init.headers['x-auth-token']).toBe(TOKEN);
      expect(calls[1].url).toBe('https://storage.example.com/signed?x=1');
      expect(calls[1].init.headers['x-auth-token']).toBeUndefined();
    });
  });
});

const build = (status) => ({ id: 'build1', status });

describe('waitForBuild', () => {
  it('reports each status change once and returns the finished build', async () => {
    const statuses = ['queued', 'building', 'building', 'finished'];
    const client = { getBuild: async () => build(statuses.shift()) };
    const seen = [];

    const result = await waitForBuild(client, 'build1', {
      onStatus: (b) => seen.push(b.status),
      sleep: async () => {},
    });

    expect(result.status).toBe('finished');
    expect(seen).toEqual(['queued', 'building', 'finished']);
  });

  it('retries a temporary network failure but not a rejected request', async () => {
    const answers = [new CodemagicError('連不到 Codemagic'), build('failed')];
    const client = {
      getBuild: async () => {
        const next = answers.shift();
        if (next instanceof Error) throw next;
        return next;
      },
    };
    await expect(waitForBuild(client, 'build1', { sleep: async () => {} })).resolves.toEqual(
      build('failed'),
    );

    const rejecting = {
      getBuild: async () => {
        throw new CodemagicError('not found', 404);
      },
    };
    await expect(waitForBuild(rejecting, 'build1', { sleep: async () => {} })).rejects.toThrow(
      'not found',
    );
  });

  it('stops waiting after the timeout', async () => {
    let time = 0;
    const client = { getBuild: async () => build('building') };
    await expect(
      waitForBuild(client, 'build1', {
        interval: 60_000,
        timeout: 120_000,
        now: () => time,
        sleep: async (ms) => {
          time += ms;
        },
      }),
    ).rejects.toThrow('還沒結束');
  });
});

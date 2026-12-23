import { describe, expect, it } from 'vitest';

import robotsTxt from '../../public/robots.txt?raw';
import vercelJson from '../../vercel.json?raw';

type Header = { key: string; value: string };
type HeaderRule = { source: string; headers: Header[] };
type Rewrite = { source: string; destination: string };
type VercelConfig = { headers: HeaderRule[]; rewrites: Rewrite[] };

const config = JSON.parse(vercelJson) as VercelConfig;

// Vercel 的 source 是 path-to-regexp，這裡用到的 (.*) 與 (?!...) 都能直接當正規表示式比對
function matches(source: string, urlPath: string) {
  return new RegExp(`^${source}$`).test(urlPath);
}

// 同一個網址命中多條規則時，同名標頭會重複，所以每個標頭名稱只能由一條規則提供
function headersFor(urlPath: string) {
  const merged = new Map<string, string[]>();
  for (const rule of config.headers) {
    if (!matches(rule.source, urlPath)) continue;
    for (const { key, value } of rule.headers) {
      merged.set(key, [...(merged.get(key) ?? []), value]);
    }
  }
  return merged;
}

describe('#215 安全標頭', () => {
  it.each(['/', '/history', '/api-docs/index.html'])('%s 帶基本安全標頭', (urlPath) => {
    const headers = headersFor(urlPath);
    expect(headers.get('X-Content-Type-Options')).toEqual(['nosniff']);
    expect(headers.get('X-Frame-Options')).toEqual(['DENY']);
    expect(headers.get('Referrer-Policy')).toEqual(['strict-origin-when-cross-origin']);
    expect(headers.get('Strict-Transport-Security')).toEqual(['max-age=31536000']);
  });

  it('只開放程式用到的瀏覽器功能給本站，並關閉鏡頭、麥克風與 USB', () => {
    const [policy] = headersFor('/').get('Permissions-Policy') ?? [];
    for (const feature of ['geolocation', 'screen-wake-lock', 'web-share', 'clipboard-write']) {
      expect(policy).toContain(`${feature}=(self)`);
    }
    for (const feature of ['camera', 'microphone', 'usb']) {
      expect(policy).toContain(`${feature}=()`);
    }
  });

  it.each(['/', '/history/abc', '/robots.txt'])('%s 恰好一組主站 CSP（只回報）', (urlPath) => {
    const headers = headersFor(urlPath);
    const csp = headers.get('Content-Security-Policy-Report-Only') ?? [];
    expect(csp).toHaveLength(1);
    expect(headers.has('Content-Security-Policy')).toBe(false);
    expect(csp[0]).toContain("default-src 'self'");
    expect(csp[0]).toContain('https://server.arcgisonline.com');
    expect(csp[0]).toContain("frame-ancestors 'none'");
    expect(csp[0]).not.toContain('cdn.jsdelivr.net');
  });

  it('主站 CSP 放行 Cloudflare Turnstile 的腳本與 iframe（#215 機器人驗證）', () => {
    const [csp] = headersFor('/').get('Content-Security-Policy-Report-Only') ?? [];
    const directive = (name: string) =>
      csp
        .split(';')
        .map((part) => part.trim())
        .find((part) => part.startsWith(`${name} `));
    expect(directive('script-src')).toBe("script-src 'self' https://challenges.cloudflare.com");
    expect(directive('frame-src')).toBe("frame-src 'self' https://challenges.cloudflare.com");
    // siteverify 由後端呼叫，瀏覽器不需要連線到 Cloudflare
    expect(directive('connect-src')).toBe("connect-src 'self'");
  });

  it('/api-docs 恰好一組自己的 CSP，允許 jsDelivr，且不被收錄', () => {
    const headers = headersFor('/api-docs/index.html');
    const csp = headers.get('Content-Security-Policy-Report-Only') ?? [];
    expect(csp).toHaveLength(1);
    expect(csp[0]).toContain('https://cdn.jsdelivr.net');
    expect(headers.get('X-Robots-Tag')).toEqual(['noindex']);
  });
});

describe('#215 robots.txt', () => {
  it('不讓守規矩的爬蟲抓 API 與 API 文件', () => {
    expect(robotsTxt).toContain('User-agent: *');
    expect(robotsTxt).toContain('Disallow: /api/');
    expect(robotsTxt).toContain('Disallow: /api-docs/');
  });

  it('單頁應用程式的轉址不會吃掉 /api/，robots.txt 放在 public 由部署平台當檔案服務', () => {
    const spa = config.rewrites.find((rewrite) => rewrite.destination === '/index.html');
    expect(spa).toBeDefined();
    // Vercel 先找檔案再套用轉址（與現有的圖示、音效相同），這裡只確認檔案存在、API 不被轉走
    expect(matches(spa!.source, '/api/v1/activities')).toBe(false);
    expect(robotsTxt.length).toBeGreaterThan(0);
  });
});

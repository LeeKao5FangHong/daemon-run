import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import bushDay from '@/assets/scenery/flower-bush-morning.svg';
import bushNight from '@/assets/scenery/flower-bush-night.svg';
import grassDay from '@/assets/scenery/ground-grass-morning.svg';
import grassNight from '@/assets/scenery/ground-grass-night.svg';
import mountainDay from '@/assets/scenery/mountain-morning.svg';
import mountainNight from '@/assets/scenery/mountain-night.svg';

import { HeaderScenery } from './HeaderScenery';
import { LandscapeScenery } from './LandscapeScenery';

// 系統設定為深色時，背景的山、地面、花叢、草葉換成夜晚版；淺色時維持早晨版
function mockColorScheme(isDark: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('prefers-color-scheme: dark') ? isDark : false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

const sources = (container: HTMLElement) =>
  [...container.querySelectorAll('img')].map((image) => image.getAttribute('src') ?? '');

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('背景的深色模式', () => {
  it('深色：地景全部用夜晚版素材', () => {
    mockColorScheme(true);
    const all = sources(render(<LandscapeScenery />).container);
    for (const night of [mountainNight, bushNight, grassNight]) expect(all).toContain(night);
    for (const day of [mountainDay, bushDay, grassDay]) expect(all).not.toContain(day);
  });

  it('淺色：地景維持早晨版素材', () => {
    mockColorScheme(false);
    const all = sources(render(<LandscapeScenery />).container);
    for (const day of [mountainDay, bushDay, grassDay]) expect(all).toContain(day);
    for (const night of [mountainNight, bushNight, grassNight]) expect(all).not.toContain(night);
  });

  it('外層指定素材時照外層的（計時頁依時段）', () => {
    mockColorScheme(true);
    const assets = {
      mountain: '/m.svg',
      bush: '/b.svg',
      sand: '/s.svg',
      grass: '/g.svg',
      blades: '/l.svg',
    };
    const { container } = render(<LandscapeScenery assets={assets} />);
    expect(sources(container)).toContain('/m.svg');
  });

  it('頁首的山：深色用夜晚版、淺色用早晨版', () => {
    mockColorScheme(true);
    const { unmount } = render(<HeaderScenery />);
    expect(screen.getByTestId('mountain').getAttribute('src')).toBe(mountainNight);
    unmount();
    mockColorScheme(false);
    render(<HeaderScenery />);
    expect(screen.getByTestId('mountain').getAttribute('src')).toBe(mountainDay);
  });
});

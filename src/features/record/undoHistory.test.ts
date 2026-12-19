import { afterEach, describe, expect, it, vi } from 'vitest';

import { reloadToClearUndo } from './undoHistory';

describe('reloadToClearUndo（issue #173）', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('沒打字不重載；打過字才重載；離線不重載', () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });

    reloadToClearUndo();
    expect(reload).not.toHaveBeenCalled();

    document.body.dispatchEvent(new Event('input', { bubbles: true }));
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    reloadToClearUndo();
    expect(reload).not.toHaveBeenCalled();

    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    reloadToClearUndo();
    expect(reload).toHaveBeenCalledOnce();
  });
});

import { act } from '@testing-library/react';

// jsdom 沒有 IntersectionObserver，用可手動觸發的替身
const observers = new Set<FakeIntersectionObserver>();

class FakeIntersectionObserver {
  private readonly callback: IntersectionObserverCallback;
  target: Element | null = null;

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
  }

  observe(target: Element) {
    this.target = target;
    observers.add(this);
  }

  unobserve() {
    observers.delete(this);
  }

  disconnect() {
    observers.delete(this);
  }

  intersect(isIntersecting = true) {
    const entry = { isIntersecting, target: this.target } as IntersectionObserverEntry;
    this.callback([entry], this as unknown as IntersectionObserver);
  }
}

export function installIntersectionObserver() {
  globalThis.IntersectionObserver ??=
    FakeIntersectionObserver as unknown as typeof IntersectionObserver;
}

export function resetIntersectionObservers() {
  observers.clear();
}

// 模擬所有觀察點進入畫面
export function scrollToBottom() {
  act(() => {
    // 先複製一份，回呼期間新增的觀察點不在這次觸發
    const current = Array.from(observers);
    current.forEach((observer) => observer.intersect());
  });
}

// 模擬某個元素進入或離開畫面（例如捲走最上方的開關）
export function setIntersecting(target: Element, isIntersecting: boolean) {
  act(() => {
    Array.from(observers)
      .filter((observer) => observer.target === target)
      .forEach((observer) => observer.intersect(isIntersecting));
  });
}

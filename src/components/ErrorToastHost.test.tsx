import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { dismissErrorToast } from '@/lib/errorToastStore';

import { ErrorToastHost } from './ErrorToastHost';
import { FieldError } from './FieldError';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  act(() => dismissErrorToast());
  vi.useRealTimers();
});

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

it('NFR-COM-08 欄位錯誤同時跳出內容相同的小提示，3 秒後消失', () => {
  render(
    <>
      <ErrorToastHost />
      <FieldError message="信箱格式不正確" />
    </>,
  );
  const toast = screen.getByRole('alert');
  expect(toast).toHaveTextContent('信箱格式不正確');

  advance(2999);
  expect(toast).toHaveTextContent('信箱格式不正確');

  // 3 秒到了先淡出，淡完才移除；欄位旁的紅字留著
  advance(1);
  advance(700);
  expect(toast).toBeEmptyDOMElement();
  expect(screen.getByText('信箱格式不正確')).toBeInTheDocument();
});

it('NFR-COM-08 畫面上已有另一則提示時，欄位錯誤不再跳小提示', () => {
  render(
    <>
      <ErrorToastHost />
      <FieldError message="信箱或密碼錯誤，請再試一次" isToastOff />
    </>,
  );

  expect(screen.getByRole('alert')).toBeEmptyDOMElement();
});

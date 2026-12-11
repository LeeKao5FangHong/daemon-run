import { render } from '@testing-library/react';
import { expect, it } from 'vitest';

import { BadgeName } from './BadgeName';

function nowrapParts(name: string): string[] {
  const { container } = render(<BadgeName name={name} />);
  return [...container.querySelectorAll('.whitespace-nowrap')].map(
    (node) => node.textContent ?? '',
  );
}

it('數字與後面緊接的字綁在一起，不會在數字後換行', () => {
  expect(nowrapParts('跑步 100 公里')).toEqual(['100 公里']);
  expect(nowrapParts('累計運動 10 小時')).toEqual(['10 小時']);
  expect(nowrapParts('2026 聖誕節')).toEqual(['2026 聖誕節']);
});

it('沒有數字的名稱維持原樣', () => {
  expect(nowrapParts('第一次紀錄')).toEqual([]);
});

it('剛好八個中文字時固定四四換行', () => {
  const { container } = render(<BadgeName name="七日連續達成目標" />);

  expect(container.querySelector('br')).not.toBeNull();
  expect(container.innerHTML).toBe('七日連續<br>達成目標');
});

it('不是八個中文字的名稱不強制換行', () => {
  const { container } = render(<BadgeName name="第一次紀錄" />);

  expect(container.querySelector('br')).toBeNull();
});

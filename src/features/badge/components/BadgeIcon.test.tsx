import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { BadgeIcon } from './BadgeIcon';

afterEach(cleanup);

describe('徽章閃光', () => {
  it('閃光開始時對齊時間軸起點，所有徽章同一拍；其他動畫不動', () => {
    const { container } = render(<BadgeIcon src="/run.svg" isEarned className="w-16" />);
    const icon = container.firstElementChild as HTMLElement;
    const shine = { animationName: 'badge-shine', startTime: 1234 };
    const other = { animationName: 'badge-new-pop', startTime: 1234 };
    icon.getAnimations = () => [shine, other] as unknown as Animation[];

    // jsdom 沒有 AnimationEvent，React 改聽帶前綴的事件名稱
    fireEvent.animationStart(icon);
    fireEvent(icon, new Event('webkitAnimationStart', { bubbles: true }));

    expect(shine.startTime).toBe(0);
    expect(other.startTime).toBe(1234);
  });
});

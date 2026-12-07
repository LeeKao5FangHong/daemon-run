import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { RegisterStepper } from './RegisterStepper';

it('FR-AUTH-02 第二步標示為目前步驟', () => {
  render(<RegisterStepper currentStep={2} />);

  const steps = screen.getAllByRole('listitem');
  expect(steps).toHaveLength(2);
  expect(steps[0]).not.toHaveAttribute('aria-current');
  expect(steps[1]).toHaveAttribute('aria-current', 'step');
  expect(steps[1]).toHaveTextContent('建立角色');
  expect(screen.getByText('第 2 步，共 2 步')).toBeInTheDocument();
});

it('第一步標示為目前步驟', () => {
  render(<RegisterStepper currentStep={1} />);

  expect(screen.getAllByRole('listitem')[0]).toHaveAttribute('aria-current', 'step');
  expect(screen.getByRole('navigation', { name: '註冊步驟' })).toBeInTheDocument();
});

import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { SubmitButton } from './SubmitButton';

it('一般狀態可以送出', () => {
  render(<SubmitButton>下一步</SubmitButton>);

  const button = screen.getByRole('button', { name: '下一步' });
  expect(button).toHaveAttribute('type', 'submit');
  expect(button).toBeEnabled();
  expect(button).not.toHaveAttribute('aria-busy');
});

it('NFR-COM-08 送出中時停用並標示忙碌', () => {
  render(<SubmitButton isSubmitting>下一步</SubmitButton>);

  const button = screen.getByRole('button', { name: '送出中' });
  expect(button).toBeDisabled();
  expect(button).toHaveAttribute('aria-busy', 'true');
});

it('表單無效時停用', () => {
  render(<SubmitButton disabled>下一步</SubmitButton>);

  expect(screen.getByRole('button', { name: '下一步' })).toBeDisabled();
});

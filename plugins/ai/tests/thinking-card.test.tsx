// @vitest-environment happy-dom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { ThinkingCard } from '../tools/thinking-card';

const WORDS = { now: 'Thinking…', stillWorking: 'Still working on it.' };

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test('the card says the AI is thinking as soon as it shows', () => {
  render(<ThinkingCard words={WORDS} />);

  expect(screen.getByText('Thinking…')).toBeDefined();
});

test('after 10 seconds the card says the AI is still working', () => {
  vi.useFakeTimers();
  render(<ThinkingCard words={WORDS} />);

  act(() => {
    vi.advanceTimersByTime(10_000);
  });

  expect(screen.getByText('Still working on it.')).toBeDefined();
});

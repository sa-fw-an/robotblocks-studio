// @vitest-environment happy-dom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ThinkingCard } from '../tools/thinking-card';

beforeEach(() => {
  vi.useFakeTimers();
  render(<ThinkingCard find={(key) => key} />);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function waitSeconds(seconds: number) {
  act(() => {
    vi.advanceTimersByTime(seconds * 1000);
  });
}

test('the card says the AI is thinking as soon as it shows', () => {
  expect(screen.getByText('status.asking')).toBeDefined();
});

test('the card says more as the wait grows: after 10 seconds, 45 seconds and 2 minutes', () => {
  waitSeconds(10);
  expect(screen.getByText('status.stillWorking')).toBeDefined();

  waitSeconds(35);
  expect(screen.getByText('status.slow')).toBeDefined();

  waitSeconds(75);
  expect(screen.getByText('status.verySlow')).toBeDefined();
});

test('what the AI is doing shows first, then the later words take over', () => {
  cleanup();
  render(<ThinkingCard find={(key) => key} words="Fixing it" />);
  expect(screen.getByText('Fixing it')).toBeDefined();

  waitSeconds(10);
  expect(screen.getByText('status.stillWorking')).toBeDefined();
});

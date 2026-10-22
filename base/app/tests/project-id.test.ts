import { afterEach, expect, test, vi } from 'vitest';
import { newProjectId } from '../src/storage/project-files';

afterEach(() => {
  vi.unstubAllGlobals();
});

test('a new project id works on a page that is not a secure context', () => {
  // Phones on the local network reach the dev server over plain http, where randomUUID is missing.
  vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) });

  expect(newProjectId()).toMatch(/^p_[0-9a-f]{32}$/);
});

test('two new project ids are different', () => {
  expect(newProjectId()).not.toBe(newProjectId());
});

// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest';
import { downloadFile } from '../src/index';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test('a downloaded file keeps its address a while after the click, so the download can start', () => {
  vi.useFakeTimers();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  const names: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });

  downloadFile('heap.json', '[]', 'application/json');
  expect(names).toEqual(['heap.json']);
  expect(revoke).not.toHaveBeenCalled();

  vi.runAllTimers();
  expect(revoke).toHaveBeenCalledWith('blob:test');
});

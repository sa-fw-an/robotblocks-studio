import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

const ROOT = join(import.meta.dirname, '../../..');

// With 5,000 blocks open, one such rule makes every edit about a third slower.
test('no style counts children inside :has()', () => {
  const files = globSync('{base,plugins}/**/*.css', { cwd: ROOT, exclude: ['**/node_modules'] });

  const slow = files.filter((file) =>
    /:has\([^{]*:nth-/.test(readFileSync(join(ROOT, file), 'utf8')),
  );

  expect(files.length).toBeGreaterThan(0);
  expect(slow).toEqual([]);
});

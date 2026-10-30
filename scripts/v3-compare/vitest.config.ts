import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

// The v3 comparison's headless half: records what our app does with each example. Never part of the checks.
export default defineConfig({
  root: join(import.meta.dirname, '../..'),
  test: { include: ['apps/studio/tests/examples-record.run.ts'] },
});

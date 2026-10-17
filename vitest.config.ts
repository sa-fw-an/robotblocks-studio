import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['**/*.test.ts'],
    exclude: [
      '**/node_modules/**',
      '**/e2e/**',
      'Context/**',
      'scripts/fixtures/**',
      'scripts/plugin-template/**',
    ],
  },
});

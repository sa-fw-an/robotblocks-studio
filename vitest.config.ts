import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['**/*.test.{ts,tsx}'],
    exclude: [
      '**/node_modules/**',
      '**/e2e/**',
      'Context/**',
      'scripts/fixtures/**',
      'scripts/plugin-template/**',
    ],
  },
});

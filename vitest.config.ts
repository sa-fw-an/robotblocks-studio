import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The usual 5 seconds is too short for the slowest tests while the computer is busy, as before a push.
    testTimeout: 20_000,
    include: ['**/*.test.{ts,tsx}'],
    exclude: [
      '**/node_modules/**',
      '**/e2e/**',
      '.claude/**',
      'Context/**',
      'scripts/fixtures/**',
      'scripts/plugin-template/**',
    ],
  },
});

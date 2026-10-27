import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { oneFilePage } from './checks/one-file-page.ts';

// The play-only page is built first, as one HTML file; the app's build then ships it (05 §11.4).
export default defineConfig({
  base: './',
  plugins: [react(), oneFilePage()],
  build: {
    outDir: 'dist/player',
    // Every sound, picture, style and code file goes inside the page, so it plays with nothing else.
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    rolldownOptions: {
      input: 'player.html',
      output: { codeSplitting: false },
    },
  },
});

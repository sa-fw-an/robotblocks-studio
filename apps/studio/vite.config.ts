import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths, so the app works from any folder on any static host (10 §4).
  base: './',
  plugins: [react()],
  build: {
    rolldownOptions: {
      // The Step 1 test pages are built next to the app (12 §5).
      input: ['index.html', 'bare.html', 'sound-check.html'],
    },
  },
});

import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import type { Rolldown } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
// The config runs in Node before the build, so it reads the Light theme's file itself.
import lightTheme from '../../base/app/src/themes/light.json' with { type: 'json' };
import { BUILD_FILE_PATTERNS, MEDIA_FILE } from './checks/build-files.ts';
import { entryWithoutPlugins } from './checks/entry-without-plugins.ts';
import { linkPreview } from './checks/link-preview.ts';
import { shipPlayerPage } from './checks/one-file-page.ts';
import { appPagePolicy } from './checks/page-security.ts';

const PLUGIN_MAIN = /\/plugins\/([^/]+)\/main\.ts$/;
// A part of a plugin that the plugin itself loads later, like the intro's 3D film.
const PLUGIN_PART = /\/plugins\/([^/]+)\/[^?]+$/;
const EXAMPLE_FILE = /\/apps\/studio\/examples\/([^/]+)\.json\?raw$/;
const EXAMPLE_ASSET = /\/apps\/studio\/examples\/assets\//;
const PLUGIN_STYLES = /(?:^|\/)plugins\/([^/]+)\//;
const WORDS_FILE = /\/text\/[^/]+\.json$/;
const PLUGIN_WORDS = /\/plugins\/[^/]+\/text\/([^/]+)\.json$/;
// A library only one plugin loads, when it is used: the video exporter's MP4 writer, the intro's 3D library.
const PLUGIN_LIBRARY = /\/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?(mediabunny|three)\//;
const MAX_LISTED_FILE_BYTES = 20 * 1024 * 1024;
const SOUND_FILE = /\.(wav|mp3|ogg|m4a|flac)$/;
const EXAMPLE_PICTURE = /\/examples\/pictures\//;

// Plugin code, examples and words files get their own folders, so the service worker can tell them from the shell.
// A plugin's main file, a library only one plugin loads, or undefined for other code.
function pluginChunkName(moduleId: string): string | undefined {
  const plugin = PLUGIN_MAIN.exec(moduleId)?.[1];
  if (plugin !== undefined) return `assets/plugins/${plugin}-[hash].js`;
  const library = PLUGIN_LIBRARY.exec(moduleId)?.[1];
  if (library !== undefined) return `assets/plugins/${library}-[hash].js`;
  return undefined;
}

function chunkFileName(chunk: Rolldown.PreRenderedChunk): string {
  const moduleId = chunk.facadeModuleId ?? '';
  const pluginName = pluginChunkName(moduleId);
  if (pluginName !== undefined) return pluginName;
  const example = EXAMPLE_FILE.exec(moduleId)?.[1];
  if (example !== undefined) return `assets/examples/${example}-[hash].js`;
  if (EXAMPLE_ASSET.test(moduleId)) return 'assets/examples/[name]-[hash].js';
  if (chunk.moduleIds.every((id) => WORDS_FILE.test(id))) return 'assets/text/[name]-[hash].js';
  const pluginPart = PLUGIN_PART.exec(moduleId)?.[1];
  if (pluginPart !== undefined) return `assets/plugins/${pluginPart}-[name]-[hash].js`;
  return 'assets/[name]-[hash].js';
}

function assetFileName(asset: Rolldown.PreRenderedAsset): string {
  if (asset.names.some((name) => MEDIA_FILE.test(name)))
    return 'assets/media/[name]-[hash][extname]';
  const plugin = PLUGIN_STYLES.exec(asset.originalFileNames[0] ?? '')?.[1];
  if (plugin !== undefined) return `assets/plugins/${plugin}-[hash][extname]`;
  return 'assets/[name]-[hash][extname]';
}

// Every plugin's words load at the start, so each language is one file, not one for each plugin.
const wordsByLanguage = {
  test: PLUGIN_WORDS,
  name: (moduleId: string) => PLUGIN_WORDS.exec(moduleId)?.[1] ?? null,
};

// Manifest URLs are relative, so one build installs from any folder.
const offline = VitePWA({
  strategies: 'injectManifest',
  srcDir: 'sw',
  filename: 'sw.ts',
  registerType: 'prompt',
  injectRegister: false,
  injectManifest: {
    globPatterns: BUILD_FILE_PATTERNS,
    // Only other sites load it, for a shared link.
    globIgnores: ['link-preview.png'],
    // Workbox leaves files over 2 MB out of the list; one sound may be up to 20 MB.
    maximumFileSizeToCacheInBytes: MAX_LISTED_FILE_BYTES,
  },
  manifest: {
    name: 'RobotBlocks Studio',
    short_name: 'RobotBlocks',
    start_url: './',
    scope: './',
    display: 'standalone',
    orientation: 'any',
    background_color: lightTheme.ui.bg,
    theme_color: lightTheme.ui.panel,
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
  },
});

export default defineConfig(({ mode }) => ({
  // Relative paths, so the app works from any folder on any static host.
  base: './',
  plugins: [
    react(),
    offline,
    entryWithoutPlugins(),
    shipPlayerPage(),
    linkPreview(loadEnv(mode, import.meta.dirname).VITE_RBS_SITE),
    // The page's policy lets the app call the server address the app is built with.
    appPagePolicy(loadEnv(mode, import.meta.dirname).VITE_RBS_SERVER),
  ],
  build: {
    // A small sound or example picture would be baked into the code; as a file it loads only when it is used.
    assetsInlineLimit: (file) =>
      SOUND_FILE.test(file) || EXAMPLE_PICTURE.test(file) ? false : undefined,
    rolldownOptions: {
      // The test pages are built next to the app.
      input: ['index.html', 'bare.html', 'sound-check.html'],
      output: {
        chunkFileNames: chunkFileName,
        assetFileNames: assetFileName,
        codeSplitting: { groups: [wordsByLanguage] },
      },
    },
  },
}));

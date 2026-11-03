import { readFileSync } from 'node:fs';
import type { Plugin, Rolldown } from 'vite';
import { withPlayerPolicy } from './page-security.ts';

// Where the play-only page's build puts its one file, for the app's own build to ship (05 §11.4).
const PLAYER_PAGE_FILE = 'dist/player/player.html';

// Vite leaves its preload marker in code that has no other files to load; nothing to preload is `void 0`.
const PRELOAD_MARKER = '__VITE_PRELOAD__';

// Inside a script element, `</script` would end it early and `<!--` can confuse the reader, so both are escaped.
function safeInScript(code: string): string {
  return code
    .replaceAll(PRELOAD_MARKER, 'void 0')
    .replaceAll('</script', '<\\/script')
    .replaceAll('<!--', '<\\!--');
}

function tagPattern(tag: string, fileName: string): RegExp {
  const name = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`<${tag}[^>]*"\\./${name}"[^>]*>(</script>)?`);
}

// Functions as replacements, so a `$` in the code is never read as a replacement pattern.
function inlineFile(
  page: string,
  fileName: string,
  file: Rolldown.OutputChunk | Rolldown.OutputAsset,
) {
  if (file.type === 'chunk') {
    return page.replace(
      tagPattern('script', fileName),
      () => `<script type="module">${safeInScript(file.code)}</script>`,
    );
  }
  return page.replace(tagPattern('link', fileName), () => `<style>${String(file.source)}</style>`);
}

/** Puts the page's code and styles inside its HTML file, so the build gives one file and nothing else. */
export function oneFilePage(): Plugin {
  return {
    name: 'one-file-page',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const page = Object.values(bundle).find((file) => file.fileName.endsWith('.html'));
      if (page?.type !== 'asset') this.error('The one-file page build has no HTML page');
      let html = String(page.source);
      for (const [fileName, file] of Object.entries(bundle)) {
        if (file === page) continue;
        html = inlineFile(html, fileName, file);
        Reflect.deleteProperty(bundle, fileName);
      }
      page.source = withPlayerPolicy(html);
    },
  };
}

/** Ships the play-only page, built first, in its own folder, so the service worker keeps it after its first use, not in the shell. */
export function shipPlayerPage(): Plugin {
  let page = '';
  return {
    name: 'ship-player-page',
    apply: 'build',
    buildStart() {
      page = readFileSync(PLAYER_PAGE_FILE, 'utf8');
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'assets/player/player.html', source: page });
    },
  };
}

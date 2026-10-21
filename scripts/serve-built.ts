import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, isAbsolute, join, relative, sep } from 'node:path';

// A plain static server for the built app, like any simple host: no rewrites, no redirects (10 §4).
// It serves the same folder at `/` and at `/a/b/`, so tests can check that one build works in both.
const SUBFOLDER = '/a/b';
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

/** The file inside the built folder for a request path, or undefined if the path climbs out. */
export function fileForPath(folder: string, path: string): string | undefined {
  const inFolder =
    path === SUBFOLDER || path.startsWith(`${SUBFOLDER}/`) ? path.slice(SUBFOLDER.length) : path;
  // A host that serves the folder's page without adding the slash: the page must fix it (10 §4).
  const file = inFolder === '' || inFolder.endsWith('/') ? `${inFolder}/index.html` : inFolder;
  const full = join(folder, file);
  // Compared by relative path, so a sibling folder like `dist2` is not taken for `dist`.
  const fromFolder = relative(folder, full);
  const isOutside =
    fromFolder === '..' || fromFolder.startsWith(`..${sep}`) || isAbsolute(fromFolder);
  return isOutside ? undefined : full;
}

function serve(folder: string, port: number): void {
  createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname;
    const file = fileForPath(folder, path);
    if (file === undefined) {
      response.writeHead(404).end();
      return;
    }
    readFile(file).then(
      (bytes) => {
        response.writeHead(200, {
          'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
        });
        response.end(bytes);
      },
      () => {
        response.writeHead(404).end();
      },
    );
  }).listen(port);
}

if (import.meta.main) serve(process.argv[2] ?? 'dist', Number(process.argv[3] ?? '4174'));

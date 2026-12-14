import { createHash } from 'node:crypto';
import type { Plugin } from 'vite';

// A script the browser runs from the page itself: no src, and not a JSON data block, which never runs.
const INLINE_SCRIPT =
  /<script(?![^>]*\ssrc=)(?![^>]*type="application\/json")[^>]*>([\s\S]*?)<\/script>/g;
const INLINE_STYLE = /<style[^>]*>([\s\S]*?)<\/style>/g;
const CHARSET_TAG = '<meta charset="UTF-8" />';
// Plugins that use the shared server call it: any https address, or a server on this computer.
const SERVER_SOURCES = ['https:', 'http://localhost:*', 'http://127.0.0.1:*'];

/** A CSP source for one piece of inline code: its SHA-256 in base64, as the browser works it out. */
function hashSource(code: string): string {
  return `'sha256-${createHash('sha256').update(code, 'utf8').digest('base64')}'`;
}

function hashesOf(html: string, pattern: RegExp): string {
  return [...html.matchAll(pattern)].map((match) => hashSource(match[1] ?? '')).join(' ');
}

// The server address the app is built with may be plain http on another computer, so it is allowed too.
function serverSources(builtServerAddress: string | undefined): string[] {
  if (builtServerAddress === undefined || !URL.canParse(builtServerAddress)) return SERVER_SOURCES;
  return [...SERVER_SOURCES, new URL(builtServerAddress).origin];
}

// The page's content security policy. The sound service and the GIF reader fetch the page's own blob: and data: addresses.
function appPolicy(html: string, builtServerAddress: string | undefined): string {
  return [
    "default-src 'self'",
    `script-src 'self' ${hashesOf(html, INLINE_SCRIPT)}`,
    "style-src 'self'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src 'self' blob: data: ${serverSources(builtServerAddress).join(' ')}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
  ].join('; ');
}

// The play-only page is one file that may open from anywhere, so it allows nothing from any address.
function playerPolicy(html: string): string {
  return [
    "default-src 'none'",
    `script-src ${hashesOf(html, INLINE_SCRIPT)}`,
    `style-src ${hashesOf(html, INLINE_STYLE)}`,
    'img-src data: blob:',
    'media-src data: blob:',
    'connect-src data: blob:',
    'worker-src blob:',
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
}

// Right after the charset, so the policy comes before anything it covers.
function withPolicy(html: string, policy: string): string {
  if (!html.includes(CHARSET_TAG))
    throw new Error('The page has no charset tag to put its policy after');
  const tag = `<meta http-equiv="Content-Security-Policy" content="${policy}" />`;
  return html.replace(CHARSET_TAG, () => `${CHARSET_TAG}\n    ${tag}`);
}

/** The app page with its Content Security Policy, holding the hash of each inline script it has now. */
export function withAppPolicy(html: string, builtServerAddress?: string): string {
  return withPolicy(html, appPolicy(html, builtServerAddress));
}

/** The one-file play-only page with its policy: only its own inline code and styles may run. */
export function withPlayerPolicy(html: string): string {
  return withPolicy(html, playerPolicy(html));
}

/** Adds the policy to every page the app's build makes, worked out from the built page, so a hash can't go stale. Not in dev, where Vite adds inline code and styles of its own. */
export function appPagePolicy(builtServerAddress: string | undefined): Plugin {
  return {
    name: 'app-page-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html) => withAppPolicy(html, builtServerAddress),
    },
  };
}

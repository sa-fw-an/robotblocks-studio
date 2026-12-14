import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { withAppPolicy, withPlayerPolicy } from '../checks/page-security';

const APP_PAGE = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const PLAYER_PAGE =
  '<head><meta charset="UTF-8" /><title>Song</title></head><body>' +
  '<script type="application/json" id="rbs-project"></script>' +
  '<script type="module">play()</script><style>p{}</style></body>';

function policyOf(html: string): string {
  const policy = /<meta http-equiv="Content-Security-Policy" content="([^"]*)" \/>/.exec(html)?.[1];
  if (policy === undefined) throw new Error('The page has no policy');
  return policy;
}

function directive(policy: string, name: string): string[] {
  const found = policy.split('; ').find((part) => part.startsWith(`${name} `));
  return found === undefined ? [] : found.split(' ').slice(1);
}

// Worked out here, not with the build's own code, so a mistake there can't hide.
function sha256Source(code: string): string {
  return `'sha256-${createHash('sha256').update(code).digest('base64')}'`;
}

function slashFixScript(html: string): string {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
  expect(scripts).toHaveLength(1);
  return scripts[0] ?? '';
}

test("the app page's policy allows exactly the inline slash-fix script it has now", () => {
  const scriptSources = directive(policyOf(withAppPolicy(APP_PAGE)), 'script-src');

  expect(scriptSources).toEqual(["'self'", sha256Source(slashFixScript(APP_PAGE))]);
});

test('a changed slash-fix script gets its new hash, never the old one', () => {
  const oldScript = slashFixScript(APP_PAGE);
  const changedPage = APP_PAGE.replace(oldScript, `${oldScript}// changed\n`);

  const scriptSources = directive(policyOf(withAppPolicy(changedPage)), 'script-src');

  expect(scriptSources).toContain(sha256Source(slashFixScript(changedPage)));
  expect(scriptSources).not.toContain(sha256Source(oldScript));
});

test('the app page allows nothing unsafe, and other sites only for calls to a server', () => {
  const policy = policyOf(withAppPolicy(APP_PAGE));
  const withoutCalls = policy.replace(/connect-src [^;]*/, '');

  expect(policy).not.toContain('unsafe');
  expect(withoutCalls).not.toMatch(/https?:/);
  expect(directive(policy, 'style-src')).toEqual(["'self'"]);
  expect(directive(policy, 'object-src')).toEqual(["'none'"]);
});

test('the app may call an https server, or a plain http server on this computer', () => {
  const connectSources = directive(policyOf(withAppPolicy(APP_PAGE)), 'connect-src');

  expect(connectSources).toEqual([
    "'self'",
    'blob:',
    'data:',
    'https:',
    'http://localhost:*',
    'http://127.0.0.1:*',
  ]);
});

test('the app may call the server address it is built with, even on plain http', () => {
  const page = withAppPolicy(APP_PAGE, 'http://192.168.1.20:8787/rbs');

  expect(directive(policyOf(page), 'connect-src')).toContain('http://192.168.1.20:8787');
});

test('the policy comes right after the charset, before any script it covers', () => {
  const page = withAppPolicy(APP_PAGE);

  expect(page.indexOf('Content-Security-Policy')).toBeGreaterThan(page.indexOf('charset'));
  expect(page.indexOf('Content-Security-Policy')).toBeLessThan(page.indexOf('<script'));
});

test('the play-only page allows only its own inline code and styles, by hash', () => {
  const policy = policyOf(withPlayerPolicy(PLAYER_PAGE));

  expect(directive(policy, 'default-src')).toEqual(["'none'"]);
  expect(directive(policy, 'script-src')).toEqual([sha256Source('play()')]);
  expect(directive(policy, 'style-src')).toEqual([sha256Source('p{}')]);
});

import { expect, test } from 'vitest';
import { oneFilePage } from '../checks/one-file-page';
import { withPlayerPolicy } from '../checks/page-security';

const PAGE =
  '<head><meta charset="UTF-8" />' +
  '<script type="module" crossorigin src="./assets/player-a1.js"></script>' +
  '<link rel="stylesheet" crossorigin href="./assets/player-a1.css"></head><body></body>';

// A built bundle with only the parts the plugin reads: the page, its code and its styles.
function makeBundle(code: string): Record<string, Record<string, string>> {
  return {
    'player.html': { type: 'asset', fileName: 'player.html', source: PAGE },
    'assets/player-a1.js': { type: 'chunk', fileName: 'assets/player-a1.js', code },
    'assets/player-a1.css': { type: 'asset', fileName: 'assets/player-a1.css', source: 'p{}' },
  };
}

function build(code: string): Record<string, Record<string, string>> {
  const bundle = makeBundle(code);
  const hook = oneFilePage().generateBundle;
  if (typeof hook !== 'function') throw new Error('one-file-page has no generateBundle');
  // The stand-ins hold only what the hook reads; Vite's full types are far bigger (checked boundary).
  void hook.call(
    {
      error: (words: string) => {
        throw new Error(words);
      },
    } as never,
    {} as never,
    bundle as never,
    false,
  );
  return bundle;
}

test('the build gives one HTML file with its code and styles inside', () => {
  const bundle = build('go()');

  expect(Object.keys(bundle)).toEqual(['player.html']);
  expect(bundle['player.html']?.source).toBe(
    withPlayerPolicy(
      '<head><meta charset="UTF-8" /><script type="module">go()</script><style>p{}</style></head><body></body>',
    ),
  );
});

test('code that says </script, <!-- or $& stays inside its script element', () => {
  const bundle = build('say("</script>", "<!--", "$&")');

  expect(bundle['player.html']?.source).toContain(
    '<script type="module">say("<\\/script>", "<\\!--", "$&")</script>',
  );
});

test("Vite's leftover preload marker becomes nothing to preload", () => {
  const bundle = build('load(f, __VITE_PRELOAD__, url)');

  expect(bundle['player.html']?.source).toContain('load(f, void 0, url)');
});

import { readFileSync } from 'node:fs';
import { makeEmptyProject } from '@rbs/program';
import { expect, test } from 'vitest';
import { PROJECT_ELEMENT_ID, fillPlayerPage } from '../src/player/player-file';

const PAGE = readFileSync(new URL('../player.html', import.meta.url), 'utf8');

function makeProject(title: string) {
  return makeEmptyProject({ id: 'p1', title, now: '2026-10-22T00:00:00Z', appVersion: '0.1.0' });
}

// Reads the project back the way the play-only page does: the element's text, as JSON.
function readProjectBack(page: string): unknown {
  const start = page.indexOf(`id="${PROJECT_ELEMENT_ID}">`) + `id="${PROJECT_ELEMENT_ID}">`.length;
  return JSON.parse(page.slice(start, page.indexOf('</script>', start)));
}

test('the play-only page has an empty place for the project, as data', () => {
  expect(PAGE).toContain(`<script type="application/json" id="${PROJECT_ELEMENT_ID}"></script>`);
});

test('the exported page holds the project as JSON that reads back the same', () => {
  const project = makeProject('Song');

  const page = fillPlayerPage(PAGE, project);

  expect(readProjectBack(page)).toEqual(project);
  expect(page).toContain('<title>Song</title>');
});

test('words in the project can never end the script element or add markup to the page', () => {
  const project = makeProject('</script><script>alert(1)</script> & $& "x"');

  const page = fillPlayerPage(PAGE, project);

  expect(page.match(/<\/script>/g)).toHaveLength(PAGE.match(/<\/script>/g)?.length ?? 0);
  expect(page).toContain(
    '<title>&lt;/script&gt;&lt;script&gt;alert(1)&lt;/script&gt; &amp; $&amp; &quot;x&quot;</title>',
  );
  expect(readProjectBack(page)).toEqual(project);
});

test('a page with no place for a project is refused', () => {
  expect(() => fillPlayerPage('<html></html>', makeProject('Song'))).toThrow(/no place/);
});

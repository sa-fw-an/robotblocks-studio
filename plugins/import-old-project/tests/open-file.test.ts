import { expect, test } from 'vitest';
import { openOldProject } from '../open-old-project';
import { findEnglish, makeFakeStore, oldPage, openAsProject, SMALL_SONG } from './old-files';

async function problemOf(name: string, text: string) {
  const bytes = new TextEncoder().encode(text);
  return openOldProject({ name, bytes }, makeFakeStore([]), findEnglish);
}

test('a small old project becomes our blocks, with the same slots and mouths', async () => {
  const { project } = await openAsProject('small-song.tb', JSON.stringify(SMALL_SONG));

  expect(project.blocks).toEqual({
    b0: { name: 'logic.start', inside: { do: 'b1' } },
    b1: { name: 'logic.repeat', slots: { times: 2 }, inside: { do: 'b3' }, next: 'b11' },
    b3: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'b6' } },
    b6: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } },
    b11: { name: 'turtle.forward', slots: { steps: 100 } },
  });
  expect(project.stacks).toEqual([{ top: 'b0', x: 100, y: 120 }]);
});

test('a .tb file is named after its file name', async () => {
  const { title } = await openAsProject('small_song.tb', JSON.stringify(SMALL_SONG));

  expect(title).toBe('small song');
});

test('a page the old app saved as HTML gives the same project, named by its title', async () => {
  const fromFile = await openAsProject('song.tb', JSON.stringify(SMALL_SONG));
  const fromPage = await openAsProject('song.html', oldPage("Sam's <song>", SMALL_SONG));

  expect(fromPage.project.blocks).toEqual(fromFile.project.blocks);
  expect(fromPage.title).toBe("Sam's <song>");
});

test('an escaped quote or sign inside a text block is read back as it was typed', async () => {
  const blocks = [
    [0, ['print', {}], 0, 0, [null, 1, null]],
    [1, ['text', { value: 'Tom & "Jerry" <3' }], 0, 0, [0]],
  ];

  const { project } = await openAsProject('quotes.html', oldPage('Quotes', blocks));

  expect(project.blocks.b0?.slots).toEqual({ value: 'Tom & "Jerry" <3' });
});

test('a page with no project code is not an old project', async () => {
  const opened = await problemOf('page.html', '<html><body><p>Hello</p></body></html>');

  expect(opened).toEqual({ kind: 'problem', key: 'import-old-project.notOldProject' });
});

test('our own play-only page is not an old project', async () => {
  const page = '<script type="application/json" id="rbs-project">{"format":1}</script>';

  const opened = await problemOf('song.html', page);

  expect(opened).toEqual({ kind: 'problem', key: 'import-old-project.notOldProject' });
});

test('a .tb file that is not JSON is damaged', async () => {
  const opened = await problemOf('broken.tb', '[[0, ["start"');

  expect(opened).toEqual({ kind: 'problem', key: 'import-old-project.damaged' });
});

test('JSON that is not a list of blocks is not an old project', async () => {
  const opened = await problemOf('project.tb', '{"format": 1, "blocks": {}}');

  expect(opened).toEqual({ kind: 'problem', key: 'import-old-project.notOldProject' });
});

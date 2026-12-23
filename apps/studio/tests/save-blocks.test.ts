// @vitest-environment happy-dom
import { runHeadless } from '@rbs/engine';
import { afterEach, expect, test, vi } from 'vitest';
import { block, noteOf, projectText } from './music-rhythm-project';
import type { TestBlock } from './music-rhythm-project';
import { openProject, runLive, startTestBase } from './test-base';

afterEach(() => {
  vi.restoreAllMocks();
});

// Catches each download the blocks start: its file name and its text.
function catchDownloads(): { fileName: string; text: Promise<string> }[] {
  const saved: { fileName: string; text: Promise<string> }[] = [];
  let lastFile: Blob | undefined;
  vi.spyOn(URL, 'createObjectURL').mockImplementation((file) => {
    if (file instanceof Blob) lastFile = file;
    return 'blob:test';
  });
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    saved.push({ fileName: this.download, text: lastFile?.text() ?? Promise.resolve('') });
  });
  return saved;
}

async function startWith(plugins: string[], chain: TestBlock[]) {
  const base = await startTestBase(['logic', ...plugins]);
  openProject(base, projectText([chain]));
  return base;
}

test('save as ABC saves the notes played before it, and not the ones after', async () => {
  const saved = catchDownloads();
  const base = await startWith(
    ['music', 'score', 'export-abc'],
    [noteOf('1/4', 'do'), block('export-abc.save-abc', { file: 'tune.abc' }), noteOf('1/4', 'la')],
  );

  await runLive(base);

  expect(saved.map((file) => file.fileName)).toEqual(['tune.abc']);
  const text = await saved[0]?.text;
  expect(text).toContain('C4');
  expect(text).not.toContain('A4');
});

test('save as MusicXML and save as LilyPond save their own kind of file', async () => {
  const saved = catchDownloads();
  const base = await startWith(
    ['music', 'score', 'export-musicxml', 'export-lilypond'],
    [
      noteOf('1/4'),
      block('export-musicxml.save-musicxml', { file: 'tune.musicxml' }),
      block('export-lilypond.save-lilypond', { file: 'tune.ly' }),
    ],
  );

  await runLive(base);

  expect(saved.map((file) => file.fileName)).toEqual(['tune.musicxml', 'tune.ly']);
  expect(await saved[0]?.text).toContain('<score-partwise');
  expect(await saved[1]?.text).toContain("g'4");
});

test('a save block before any note saves nothing and says why', async () => {
  const saved = catchDownloads();
  const base = await startWith(
    ['music', 'score', 'export-abc'],
    [block('export-abc.save-abc', { file: 'tune.abc' }), noteOf('1/4')],
  );

  await runLive(base);

  expect(saved).toEqual([]);
  expect(base.notified).toEqual(['score.nothingPlayedYet']);
});

test('a headless render, like an export, saves no file from a save block', async () => {
  const saved = catchDownloads();
  const base = await startWith(
    ['music', 'score', 'export-abc'],
    [noteOf('1/4'), block('export-abc.save-abc', { file: 'tune.abc' })],
  );

  await runHeadless(base.runParts, { seed: 1 });

  expect(saved).toEqual([]);
});

test('save as SVG saves the drawing so far, and no background leaves out the background', async () => {
  const saved = catchDownloads();
  const base = await startWith(
    ['stage', 'turtle', 'export-svg'],
    [
      block('turtle.forward', { steps: 100 }),
      block('export-svg.save-svg', { file: 'with.svg' }),
      block('export-svg.no-background'),
      block('export-svg.save-svg', { file: 'clear.svg' }),
    ],
  );

  await runLive(base);

  expect(saved.map((file) => file.fileName)).toEqual(['with.svg', 'clear.svg']);
  const [withBackground, clear] = await Promise.all(saved.map((file) => file.text));
  expect(withBackground).toContain('<rect');
  expect(clear).not.toContain('<rect');
  expect(clear).toContain('<polyline');
});

test('each Play saves only its own notes, not the last run', async () => {
  const saved = catchDownloads();
  const base = await startWith(
    ['music', 'score', 'export-abc'],
    [noteOf('1/4'), block('export-abc.save-abc', { file: 'tune.abc' })],
  );

  await runLive(base);
  await runLive(base);

  const [first, second] = await Promise.all(saved.map((file) => file.text));
  expect(second).toBe(first);
});

test('save as LilyPond follows the LilyPond settings, as the Export menu does', async () => {
  const saved = catchDownloads();
  const base = await startTestBase(['logic', 'music', 'score', 'export-lilypond'], [], {
    userValues: { 'export-lilypond.author': 'Ada', 'export-lilypond.includesMidi': false },
  });
  openProject(
    base,
    projectText([[noteOf('1/4'), block('export-lilypond.save-lilypond', { file: 'tune.ly' })]]),
  );

  await runLive(base);

  const text = await saved[0]?.text;
  expect(text).toContain('composer = "Ada"');
  expect(text).not.toContain('\\midi');
});

test('once a stack records notation, save blocks write only the notes it recorded', async () => {
  const saved = catchDownloads();
  const base = await startTestBase(['logic', 'music', 'score', 'export-abc']);
  openProject(
    base,
    projectText([
      [
        noteOf('1/4', 'do'),
        block('score.record-notation'),
        noteOf('1/4', 'mi'),
        block('export-abc.save-abc', { file: 'tune.abc' }),
      ],
      [noteOf('1/4', 'la')],
    ]),
  );

  await runLive(base);

  const text = await saved[0]?.text;
  // The unrecorded first note leaves a rest in its place; the other stack recorded nothing.
  expect(text).toContain('z4 E4 |]');
  expect(text).not.toContain('voice 2');
});

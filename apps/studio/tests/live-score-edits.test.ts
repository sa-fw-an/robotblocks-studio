import { fractionToText } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { addNote } from '../../../plugins/live-score/add-note';
import { editPitch } from '../../../plugins/live-score/edit-pitch';
import { toggleTie } from '../../../plugins/live-score/edit-tie';
import { toggleTuplet } from '../../../plugins/live-score/edit-tuplet';
import { findScoreKeeper } from '../../../plugins/live-score/score-keeper';
import { openProject, runLive, startTestBase } from './test-base';

// Two quarter-note chords back to back: C4 and E4, then C4 and G4.
const CHORDS = {
  format: 1,
  id: 'p_live_score_edits',
  title: 'Live score edits',
  created: '2026-11-03T00:00:00Z',
  modified: '2026-11-03T00:00:00Z',
  app: '0.7.1',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [{ top: 's1', x: 20, y: 20 }],
  blocks: {
    s1: { name: 'logic.start', inside: { do: 'n1' } },
    n1: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p1' }, next: 'n2' },
    p1: { name: 'music.pitch', slots: { pitch: { name: 'C', octave: 4 } }, next: 'p2' },
    p2: { name: 'music.pitch', slots: { pitch: { name: 'E', octave: 4 } } },
    n2: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p3' } },
    p3: { name: 'music.pitch', slots: { pitch: { name: 'C', octave: 4 } }, next: 'p4' },
    p4: { name: 'music.pitch', slots: { pitch: { name: 'G', octave: 4 } } },
  },
};

async function playChords() {
  const base = await startTestBase(['logic', 'music', 'tools', 'score', 'live-score']);
  openProject(base, JSON.stringify(CHORDS));
  const api = base.kernel.apiFor('live-score');
  const keeper = findScoreKeeper(api);
  await runLive(base);
  return { base, api, keeper };
}

test('T on a chord ties it to the next chord with a tie block, holding only the pitch they share', async () => {
  const { base, api, keeper } = await playChords();

  toggleTie(api, keeper, 'n1', 0);
  await runLive(base);

  const blocks = api.program.read().blocks;
  const tie = blocks.s1?.inside?.do ?? '';
  expect(blocks[tie]).toMatchObject({ name: 'music.tie', inside: { do: 'n1' } });
  expect(blocks.n1?.next).toBe('n2');
  const second = keeper.score.threads[0]?.notes[1];
  expect(second?.pitches.map(({ text, isHeld }) => [text, isHeld])).toEqual([
    ['C 4', true],
    ['G 4', false],
  ]);
});

test('T again takes the tie block away, and Undo brings it back', async () => {
  const { base, api, keeper } = await playChords();
  const untied = structuredClone(api.program.read().blocks);
  toggleTie(api, keeper, 'n1', 0);
  const tied = structuredClone(api.program.read().blocks);
  await runLive(base);

  toggleTie(api, keeper, 'n1', 0);

  expect(api.program.read().blocks).toEqual(untied);
  base.program.undo();
  expect(api.program.read().blocks).toEqual(tied);
});

test('3 on the first of three quarter notes makes them a triplet: each plays a third of a half note', async () => {
  const quarters = {
    ...CHORDS,
    blocks: {
      s1: { name: 'logic.start', inside: { do: 'n1' } },
      n1: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p1' }, next: 'n2' },
      n2: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p2' }, next: 'n3' },
      n3: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p3' } },
      p1: { name: 'music.pitch', slots: { pitch: { name: 'C', octave: 4 } } },
      p2: { name: 'music.pitch', slots: { pitch: { name: 'D', octave: 4 } } },
      p3: { name: 'music.pitch', slots: { pitch: { name: 'E', octave: 4 } } },
    },
  };
  const base = await startTestBase(['logic', 'music', 'tools', 'score', 'live-score']);
  openProject(base, JSON.stringify(quarters));
  const api = base.kernel.apiFor('live-score');
  const keeper = findScoreKeeper(api);
  await runLive(base);

  toggleTuplet(api, keeper, { noteBlock: 'n1', at: 0 }, 3);
  await runLive(base);

  const notes = keeper.score.threads[0]?.notes ?? [];
  expect(notes.map(({ noteValue }) => fractionToText(noteValue))).toEqual(['1/6', '1/6', '1/6']);
});

// One quarter note of E4 inside a transpose up 2, so it sounds F♯4.
const TRANSPOSED = {
  ...CHORDS,
  blocks: {
    s1: { name: 'logic.start', inside: { do: 't1' } },
    t1: { name: 'music.transpose', slots: { semitones: 2 }, inside: { do: 'n1' } },
    n1: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p1' } },
    p1: { name: 'music.pitch', slots: { pitch: { name: 'E', octave: 4 } } },
  },
};
const C5_KEY = 60;

async function playTransposed() {
  const base = await startTestBase(['logic', 'music', 'tools', 'score', 'live-score']);
  openProject(base, JSON.stringify(TRANSPOSED));
  const api = base.kernel.apiFor('live-score');
  const keeper = findScoreKeeper(api);
  await runLive(base);
  return { base, api, keeper };
}

function heardPitches(keeper: ReturnType<typeof findScoreKeeper>): string[] {
  const notes = keeper.score.threads[0]?.notes ?? [];
  return notes.flatMap((note) => note.pitches.map((pitch) => pitch.text));
}

test('a note added on the C5 row inside a transpose plays C5 at the next Play', async () => {
  const { base, api, keeper } = await playTransposed();

  addNote(api, keeper, { thread: 1, key: C5_KEY, time: 0.1 });
  await runLive(base);

  expect(heardPitches(keeper)).toEqual(['F♯ 4', 'C 5']);
});

test('a pitch moved up a step inside a transpose shows and then plays the same pitch', async () => {
  const { base, api, keeper } = await playTransposed();

  editPitch(api, keeper, 'p1', 1);
  const shown = heardPitches(keeper);
  await runLive(base);

  expect(shown).toEqual(['G 4']);
  expect(heardPitches(keeper)).toEqual(['G 4']);
});

test('a tied note moved up a step stays one tied note at the next Play', async () => {
  const tied = {
    ...CHORDS,
    blocks: {
      s1: { name: 'logic.start', inside: { do: 'tie' } },
      tie: { name: 'music.tie', inside: { do: 'n1' } },
      n1: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p1' }, next: 'n2' },
      p1: { name: 'music.pitch', slots: { pitch: { name: 'C', octave: 4 } } },
      n2: { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'p2' } },
      p2: { name: 'music.pitch', slots: { pitch: { name: 'C', octave: 4 } } },
    },
  };
  const base = await startTestBase(['logic', 'music', 'tools', 'score', 'live-score']);
  openProject(base, JSON.stringify(tied));
  const api = base.kernel.apiFor('live-score');
  const keeper = findScoreKeeper(api);
  await runLive(base);

  editPitch(api, keeper, 'p2', 1);
  await runLive(base);

  const notes = keeper.score.threads[0]?.notes ?? [];
  expect(notes.map(({ noteValue }) => fractionToText(noteValue))).toEqual(['1/2']);
  expect(heardPitches(keeper)).toEqual(['D 4']);
});

test('a note added before every note of a Start goes at the end of its mouth', async () => {
  const { api, keeper } = await playChords();

  addNote(api, keeper, { thread: 1, key: 48, time: -1 });

  const { n2 } = api.program.read().blocks;
  expect(api.program.read().blocks[n2?.next ?? '']?.name).toBe('music.note');
});

test('a Start with an empty mouth takes the added note in it', async () => {
  const { base, api, keeper } = await playChords();
  openProject(base, JSON.stringify({ ...CHORDS, blocks: { s1: { name: 'logic.start' } } }));

  addNote(api, keeper, { thread: 1, key: 48, time: -1 });

  const { blocks } = api.program.read();
  expect(blocks[blocks.s1?.inside?.do ?? '']?.name).toBe('music.note');
});

test('nothing is added below a forever, which no block can follow, and the words say so', async () => {
  const { base, api, keeper } = await playChords();
  const blocks = {
    s1: { name: 'logic.start', inside: { do: 'f1' } },
    f1: { name: 'logic.forever' },
  };
  openProject(base, JSON.stringify({ ...CHORDS, blocks }));
  const opened = structuredClone(api.program.read().blocks);

  const words = addNote(api, keeper, { thread: 1, key: 48, time: -1 });

  expect(words).toBe(api.text.find('edit.onlyInBlocks'));
  expect(api.program.read().blocks).toEqual(opened);
});

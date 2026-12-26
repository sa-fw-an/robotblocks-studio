import type { NewBlock, PluginApi, Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { exampleStack } from '../../../plugins/sing-along/example-song';
import { readSongAhead } from '../../../plugins/sing-along/notes-ahead';
import { syllableState } from '../../../plugins/sing-along/song-moment';
import { findVoices } from '../../../plugins/sing-along/song-voices';
import { readSungRun } from '../../../plugins/sing-along/sung-run';
import type { ToolsService } from '../../../plugins/tools/services';
import { messagesDelivered, startTestBase } from './test-base';
import type { TestBase } from './test-base';

const TICK_SECONDS = 0.025;
// How long before a note is heard the engine plays it.
const LOOK_AHEAD_SECONDS = 0.1;

// A quarter note with a print block for each of its verses, as in `red/blue`.
function sungNotes(words: string): NewBlock[] {
  const pitch = { name: 'music.pitch', slots: { pitch: { name: 'do', octave: 4 } } };
  return words.split(' ').map((verses) => {
    const prints = verses.split('/').map((value) => ({ name: 'logic.print', slots: { value } }));
    return { name: 'music.note', slots: { value: '1/4' }, inside: { do: [pitch, ...prints] } };
  });
}

function start(blocks: NewBlock[]): NewBlock {
  return { name: 'logic.start', inside: { do: blocks } };
}

function holder(name: string, slots: NewBlock['slots'], blocks: NewBlock[]): NewBlock {
  return { name, slots, inside: { do: blocks } };
}

async function openSong(...stacks: NewBlock[]) {
  const base = await startTestBase(['sing-along']);
  const api = base.kernel.apiFor('sing-along');
  for (const stack of stacks) {
    const tools = api.services.get<ToolsService>('tools');
    api.program.apply(tools.addStackStep(api.program.read(), [stack], 'test'));
  }
  return { base, api };
}

async function linesAhead(api: PluginApi, project: Project = api.program.read()) {
  const { threads, isCut } = await readSongAhead(api, project);
  const voices = findVoices({ threads: [], isOver: true, changes: 0 }, threads, 0, 'turns');
  return { isCut, songs: voices.map((voice) => voice.lines.map((line) => line.text).join(' ')) };
}

// The syllables lit now, one for each voice that sings.
function litNow(api: PluginApi): string[] {
  return findVoices(readSungRun(api), [], 0, 'turns').flatMap((voice) =>
    voice.lines
      .flatMap((line) => line.words)
      .flatMap((word) => word.syllables)
      .filter((syllable) => syllableState(syllable, { ...voice, now: 0 }) === 'lit')
      .map((syllable) => syllable.text),
  );
}

// The page's timer, and then its screen frame.
async function advance(base: TestBase, seconds: number): Promise<void> {
  for (let tick = 0; tick < Math.round(seconds / TICK_SECONDS); tick++) {
    base.clock.advance(TICK_SECONDS);
    await messagesDelivered();
    base.engine.showDueDrawings();
  }
}

test('the words of a repeat are known before Play, each verse in its turn', async () => {
  const { api } = await openSong(
    start([holder('logic.repeat', { times: 2 }, sungNotes('red/blue sun/sky'))]),
  );

  expect(await linesAhead(api)).toEqual({ isCut: false, songs: ['red sun blue sky'] });
});

test('two stacks give two voices, but only one when they sing the same words together', async () => {
  const { api } = await openSong(
    start(sungNotes('la la')),
    start(sungNotes('oh my')),
    start(sungNotes('la la')),
  );

  expect((await linesAhead(api)).songs).toEqual(['la la', 'oh my']);
});

test('a forever song is read ahead only so far, and says so', async () => {
  const { api } = await openSong(start([holder('logic.forever', {}, sungNotes('round'))]));

  const { isCut, songs } = await linesAhead(api);

  expect(isCut).toBe(true);
  expect(songs[0]?.startsWith('round round round')).toBe(true);
});

test('a song is read ahead once, and again after an edit', async () => {
  const { api } = await openSong(start(sungNotes('la la')));
  const before = readSongAhead(api, api.program.read());
  expect(readSongAhead(api, api.program.read())).toBe(before);

  const tools = api.services.get<ToolsService>('tools');
  api.program.apply(tools.addStackStep(api.program.read(), [start(sungNotes('oh my'))], 'test'));

  expect((await linesAhead(api)).songs).toEqual(['la la', 'oh my']);
});

test('words after a choice by chance are not shown before they are sung', async () => {
  const coin: NewBlock = {
    name: 'logic.if-else',
    plugged: {
      test: {
        name: 'logic.more',
        slots: { right: 500 },
        plugged: { left: { name: 'logic.random', slots: { from: 1, to: 1000 } } },
      },
    },
    inside: { then: sungNotes('heads'), else: sungNotes('tails') },
  };
  const { api } = await openSong(
    start([...sungNotes('toss it'), holder('logic.repeat', { times: 20 }, [coin])]),
  );

  const [song] = (await linesAhead(api)).songs;

  expect(song).toBe('toss it');
});

test('a syllable lights up when its note is heard, not when it is played ahead', async () => {
  const { base, api } = await openSong(start(sungNotes('one two')));
  await base.engine.play(1);
  while (readSungRun(api).threads[0]?.notes.length !== 2) await advance(base, TICK_SECONDS);
  expect(litNow(api)).toEqual(['one']);

  await advance(base, LOOK_AHEAD_SECONDS + TICK_SECONDS);

  expect(litNow(api)).toEqual(['two']);
});

test('pause holds the lit syllable, and stop clears it', async () => {
  const { base, api } = await openSong(start(sungNotes('one two three')));
  await base.engine.play(1);
  await advance(base, 0.2);

  base.engine.pause();
  await advance(base, 5);
  expect(litNow(api)).toEqual(['one']);

  base.engine.stop();
  await messagesDelivered();
  expect(litNow(api)).toEqual([]);
});

test('playing again starts from the first word', async () => {
  const { base, api } = await openSong(start(sungNotes('one two three')));
  await base.engine.play(1);
  await advance(base, 1);
  await base.engine.play(1);
  await advance(base, 0.2);

  expect(readSungRun(api).threads).toHaveLength(1);
  expect(litNow(api)).toEqual(['one']);
});

test('the example song is whole, and one undo takes it away', async () => {
  const { base, api } = await openSong(exampleStack('a '.repeat(25) + 'end'));
  expect((await linesAhead(api)).songs[0]?.split(' ')).toHaveLength(26);

  base.program.undo();

  expect(api.program.read().stacks).toEqual([]);
});

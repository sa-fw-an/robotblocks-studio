import { expect, test } from 'vitest';
import type {
  HitBooking,
  NoteBooking,
  SoundClockService,
  SoundService,
} from '../../sound/services';
import {
  changeSettings,
  closePlayer,
  finish,
  makePlayer,
  openSong,
  pause,
  play,
  pressPianoKey,
  releaseKeys,
  releasePianoKey,
  tick,
} from '../player';
import type { Player, PlaySettings } from '../player';
import type { PracticeSong } from '../song';
import { makeSong, noteAt, soundAt } from './make-song';

type Booked = Omit<NoteBooking, 'at'> & { at: number };
type Held = Omit<NoteBooking, 'at' | 'length'>;

const SETTINGS: PlaySettings = { speed: 1, isPartHeard: true, isWaitMode: false };
// The song's first beat is one lead and four clicks after Play.
const FIRST_BEAT = 2.1;
// What is heard now was booked this long ago.
const DELAY = 0.1;

function notUsed(): never {
  throw new Error('Play along should not need this');
}

const NO_SOUND: SoundService = {
  ...{ registerInstrument: notUsed, listInstruments: notUsed, listTunedInstruments: notUsed },
  ...{ play: notUsed, hit: notUsed, playNow: notUsed, hitNow: notUsed, bendNow: notUsed },
  ...{ playPreview: notUsed, stopInstrument: notUsed, setMasterVolume: notUsed, silence: notUsed },
  load: () => Promise.resolve({ failed: [] }),
  holdNow: notUsed,
  releaseNow: notUsed,
};

// A player on a clock the test moves. The page's clock runs 100 seconds ahead of the sound's.
function makeTestPlayer(song: PracticeSong, settings: Partial<PlaySettings> = {}) {
  const time = { now: 0 };
  const booked: Booked[] = [];
  const hits: (Omit<HitBooking, 'at'> & { at: number })[] = [];
  const held: Held[] = [];
  const released: string[] = [];
  const canSound = { answer: true };
  const clock: SoundClockService = {
    turnOn: () => Promise.resolve(canSound.answer),
    now: () => time.now,
    outputDelay: () => DELAY,
    book: (sounds, at) => {
      booked.push(...sounds.notes.map((note) => ({ ...note, at })));
      hits.push(...sounds.hits.map((hit) => ({ ...hit, at })));
    },
    cancelBooked: (channels) => {
      const kept = booked.filter(
        ({ channel, at }) => at <= time.now || !channels.includes(channel),
      );
      booked.splice(0, booked.length, ...kept);
    },
  };
  const sound: SoundService = {
    ...NO_SOUND,
    holdNow: (note) => held.push(note),
    releaseNow: (channel) => released.push(channel),
  };
  const parts = {
    ...{ sound, clock, tellChange: () => undefined, pageTime: () => time.now + 100 },
    hertzOfKey: (key: number) => key,
  };
  const player = makePlayer(parts, song, { ...SETTINGS, ...settings });
  return { player, time, booked, hits, held, released, canSound };
}

// Runs frames up to this time on the sound clock.
function runTo(player: Player, time: { now: number }, end: number): void {
  while (time.now < end) {
    time.now = Math.min(time.now + 0.02, end);
    tick(player);
  }
}

// Presses a letter-less key exactly when this clock time is heard.
function press(player: Player, key: number, heard: number, id = 'midi/1'): void {
  pressPianoKey(player, { id, key, pageTime: heard + DELAY + 100, hasOctave: true });
}

const songNotes = (booked: Booked[]) =>
  booked.filter(({ channel }) => channel.startsWith('play-along/song'));

test('Play counts in, plays the other parts, and a press on time plays the note', async () => {
  const song = makeSong([noteAt(0, 48)], [soundAt(0)]);
  const { player, time, booked } = makeTestPlayer(song);

  await play(player);
  runTo(player, time, FIRST_BEAT + DELAY);
  press(player, 48, FIRST_BEAT + 0.05);

  expect(booked.filter(({ channel }) => channel === 'play-along/click')).toHaveLength(4);
  expect(songNotes(booked).map(({ at }) => at)).toEqual([expect.closeTo(FIRST_BEAT)]);
  expect(player.practice.results).toMatchObject([{ kind: 'played' }]);
  const [result] = player.practice.results;
  expect(result?.kind === 'played' && result.late).toBeCloseTo(0.05);
});

test('the own part sounds softly, or not at all, while its drums stay as written', async () => {
  const drum = { channel: '1/drums.kick', instrument: 'drums.kick', length: 1, volume: 50 };
  const sounds = [
    soundAt(0, 'melody'),
    { kind: 'hit', stack: 'melody', at: 0, hit: drum } as const,
  ];
  const song = makeSong([noteAt(0, 48)], sounds);

  for (const isPartHeard of [true, false]) {
    const { player, time, booked, hits } = makeTestPlayer(song, { isPartHeard });
    await play(player);
    runTo(player, time, FIRST_BEAT);

    expect(songNotes(booked).map(({ volume }) => volume)).toEqual(isPartHeard ? [17.5] : []);
    expect(hits.map(({ volume }) => volume)).toEqual([50]);
  }
});

test('at half speed sounds last twice as long', async () => {
  const song = makeSong([noteAt(0, 48)], [soundAt(0, 'other', 0.5)]);
  const { player, time, booked } = makeTestPlayer(song, { speed: 0.5 });

  await play(player);
  runTo(player, time, 4.2);

  expect(songNotes(booked)[0]?.length).toBe(1);
});

test('a pause while the sounds load keeps the song from starting', async () => {
  const { player, booked } = makeTestPlayer(makeSong([noteAt(0, 48)]));

  const starting = play(player);
  pause(player);
  await starting;

  expect(player.status).toBe('paused');
  expect(booked).toEqual([]);
});

test('a pause drops what is booked, and Play goes on from there after a new count-in', async () => {
  const song = makeSong([noteAt(0, 48), noteAt(2, 50)], [soundAt(0), soundAt(1), soundAt(2)]);
  const { player, time, booked } = makeTestPlayer(song);
  await play(player);
  runTo(player, time, FIRST_BEAT + DELAY + 0.8);

  pause(player);
  expect(songNotes(booked)).toHaveLength(1);
  time.now = 60;
  await play(player);
  runTo(player, time, 62.2);

  expect(songNotes(booked)).toHaveLength(2);
  expect(songNotes(booked)[1]?.at).toBeGreaterThan(62);
  expect(player.practice.results).toEqual([{ kind: 'missed' }, undefined]);
});

test('the song ends by itself with a summary', async () => {
  const { player, time } = makeTestPlayer(makeSong([noteAt(0, 48)]));

  await play(player);
  runTo(player, time, 4);

  expect(player.status).toBe('done');
  expect(player.summary).toMatchObject({ noteCount: 1, playedCount: 0, hasPresses: false });
});

test('Stop before the first note goes back to the start with no summary', async () => {
  const { player, time } = makeTestPlayer(makeSong([noteAt(0, 48)]));
  await play(player);
  runTo(player, time, 1);

  finish(player);

  expect(player.status).toBe('ready');
  expect(player.summary).toBeUndefined();
});

test('a song that waits says which key it waits for, and goes on once it is pressed', async () => {
  const { player, time } = makeTestPlayer(makeSong([noteAt(0, 48), noteAt(1, 50)]), {
    isWaitMode: true,
  });
  await play(player);
  runTo(player, time, 10);
  expect(player.awaited.map(({ key }) => key)).toEqual([48]);

  press(player, 48, 10);
  runTo(player, time, 10.5);

  expect(player.awaited).toEqual([]);
  expect(player.songTime).toBeGreaterThan(0.2);
});

test('a key held from before, or repeated by the computer, plays no note', async () => {
  const { player, time, held } = makeTestPlayer(makeSong([noteAt(0, 48)]));
  press(player, 48, 0);
  await play(player);
  runTo(player, time, FIRST_BEAT + DELAY);

  press(player, 48, FIRST_BEAT);

  expect(held).toHaveLength(1);
  expect(player.practice.results).toEqual([undefined]);
});

test("a letter sounds the song's own note, and a real piano's key its own pitch", async () => {
  const quarterTone = { ...noteAt(0, 60), hz: 1000 };
  const { player, time, held } = makeTestPlayer(makeSong([quarterTone, noteAt(0, 48)]));
  await play(player);
  runTo(player, time, FIRST_BEAT + DELAY);
  const pageTime = FIRST_BEAT + DELAY + 100;

  pressPianoKey(player, { id: 'computer/KeyA', key: 0, pageTime, hasOctave: false });
  press(player, 72, FIRST_BEAT);

  expect(held.map(({ hz }) => hz)).toEqual([1000, 72]);
});

test('letting go of one piano leaves the keys of the others down', () => {
  const { player, released } = makeTestPlayer(makeSong([noteAt(0, 48)]));
  press(player, 48, 0, 'midi/48');
  press(player, 50, 0, 'screen/50');

  releaseKeys(player, 'midi/');
  releasePianoKey(player, 'midi/48');

  expect([...player.heldKeys.keys()]).toEqual(['screen/50']);
  expect(released).toEqual(['play-along/key/midi/48']);
});

test('a new speed counts in again from the same place', async () => {
  const { player, time } = makeTestPlayer(makeSong([noteAt(0, 48), noteAt(4, 50)]));
  await play(player);
  runTo(player, time, FIRST_BEAT + DELAY + 2);

  changeSettings(player, { ...SETTINGS, speed: 0.5 });

  expect(player.practice.line.speed).toBe(0.5);
  expect(player.practice.playFrom).toBeCloseTo(2);
});

test('with no sound the player says so and stays where it was', async () => {
  const { player, canSound } = makeTestPlayer(makeSong([noteAt(0, 48)]));
  canSound.answer = false;

  await play(player);

  expect(player.hasNoSound).toBe(true);
  expect(player.status).toBe('paused');
});

test('another song, or closing the tool, silences this one', async () => {
  const song = makeSong([noteAt(0, 48)], [soundAt(0.1)]);
  const { player, time, booked } = makeTestPlayer(song);
  await play(player);
  runTo(player, time, 2);
  expect(songNotes(booked)).toHaveLength(1);

  openSong(player, makeSong([noteAt(0, 50)]));

  expect(songNotes(booked)).toEqual([]);
  const starting = play(player);
  closePlayer(player);
  await starting;
  expect(booked.filter(({ at }) => at > time.now)).toEqual([]);
});

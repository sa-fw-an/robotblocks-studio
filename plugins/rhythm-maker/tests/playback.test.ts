import { makeFraction } from '@rbs/plugin-api';
import { expect, test, vi } from 'vitest';
import type { PreviewStep, SoundService } from '../../sound/services';
import { playRulers, playRulerSound } from '../playback';
import type { Ruler } from '../rulers';

function notUsed(): never {
  throw new Error('The preview should not need this');
}

function recordingSound(played: string[]): SoundService {
  return {
    hitNow: (hit) => played.push(`hit ${hit.instrument}`),
    playNow: (note) => played.push(`play ${note.instrument} ${String(Math.round(note.hz))}`),
    registerInstrument: notUsed,
    listInstruments: notUsed,
    listTunedInstruments: notUsed,
    load: notUsed,
    play: notUsed,
    hit: notUsed,
    stopInstrument: notUsed,
    holdNow: notUsed,
    bendNow: notUsed,
    releaseNow: notUsed,
    playPreview: notUsed,
    setMasterVolume: notUsed,
    silence: notUsed,
  };
}

test('a drum ruler plays a hit, and an instrument ruler plays middle C on its instrument', () => {
  const played: string[] = [];
  const whole = [{ value: makeFraction(1, 1), isRest: false }];

  playRulerSound(recordingSound(played), { sound: 'drums.kick', cells: whole }, 1);
  playRulerSound(recordingSound(played), { sound: 'sound.violin', cells: whole }, 1);

  expect(played).toEqual(['hit drums.kick', 'play sound.violin 262']);
});

// Two quarter notes a second.
const TEMPO = {
  secondsOf: (quarters: number) => quarters / 2,
  projectTempo: notUsed,
  isTempo: notUsed,
};

// Plays the rulers with whole notes of 2 seconds for so many lots of steps. Lists when each instrument sounds, and each piece shown.
async function playLots(rulers: Ruler[], lots: number, tempo = TEMPO) {
  const steps: PreviewStep[] = [];
  const shown: string[] = [];
  const sound: SoundService = {
    ...recordingSound([]),
    load: () => Promise.resolve({ failed: [] }),
    playPreview: (first, showStep, nextSteps) => {
      steps.push(...first);
      for (let lot = 1; lot < lots; lot += 1) steps.push(...(nextSteps?.() ?? []));
      for (const place of steps.keys()) showStep(place);
      return () => undefined;
    },
  };
  playRulers(
    sound,
    tempo,
    rulers.map((ruler, index) => ({ index, ruler })),
    (ruler, piece) => shown.push(`${String(ruler)}.${String(piece)}`),
  );
  await Promise.resolve();
  let at = 0;
  const sounds = steps.flatMap((step) => {
    const startsAt = at;
    at += step.seconds;
    return step.hits.map((hit) => [hit.instrument, startsAt]);
  });
  return { sounds, shown };
}

test('rulers of different lengths each go round on their own length, their pieces booked in the order they sound', async () => {
  const half = makeFraction(1, 2);
  const snare = {
    sound: 'drums.snare',
    cells: [
      { value: half, isRest: false },
      { value: half, isRest: true },
    ],
  };
  const kick = { sound: 'drums.kick', cells: [{ value: makeFraction(3, 4), isRest: false }] };

  const { sounds, shown } = await playLots([snare, kick], 5);

  expect(sounds).toEqual([
    ['drums.snare', 0],
    ['drums.kick', 0],
    ['drums.kick', 1.5],
    ['drums.snare', 2],
    ['drums.kick', 3],
    ['drums.snare', 4],
    ['drums.kick', 4.5],
  ]);
  expect(shown).toEqual(['0.0', '1.0', '0.1', '1.0', '0.0', '0.1', '1.0', '0.0', '1.0']);
});

test('a ruler too short to hear books at most 2000 pieces a second', async () => {
  const value = makeFraction(1, 100_000);
  const snare = { sound: 'drums.snare', cells: [{ value, isRest: false }] };

  const { sounds } = await playLots([snare], 1);

  expect(sounds).toHaveLength(2000);
});

test('the shortest piece at the fastest tempo goes round on its own length', async () => {
  const fastest = { ...TEMPO, secondsOf: (quarters: number) => (quarters * 60) / 1000 };
  const kick = { sound: 'drums.kick', cells: [{ value: makeFraction(1, 256), isRest: false }] };

  const { sounds } = await playLots([kick], 1, fastest);

  expect(sounds).toHaveLength(1067);
  expect(sounds[1]?.[1]).toBeCloseTo(0.24 / 256, 9);
});

test('a preview stopped while its instruments still load never starts', async () => {
  const playPreview = vi.fn(() => () => undefined);
  const load = () => Promise.resolve({ failed: [] });
  const kick = { sound: 'drums.kick', cells: [{ value: makeFraction(1, 1), isRest: false }] };
  const sound = { ...recordingSound([]), load, playPreview };

  playRulers(sound, TEMPO, [{ index: 0, ruler: kick }], () => undefined).stop();
  await Promise.resolve();

  expect(playPreview).not.toHaveBeenCalled();
});

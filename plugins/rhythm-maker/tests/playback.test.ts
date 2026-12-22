import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { SoundService } from '../../sound/services';
import { playRulerSound } from '../playback';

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

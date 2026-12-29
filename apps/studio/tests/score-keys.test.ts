import { expect, test } from 'vitest';
import type { MusicModesService } from '../../../plugins/music/services';
import type { ScoreService } from '../../../plugins/score/services';
import { startTestBase } from './test-base';

const MINOR_THIRD = 3;
const MAJOR_THIRD = 4;

test('sheet music writes each mode with a minor third and no major one in a minor key, and no other', async () => {
  const { kernel } = await startTestBase(['live-score']);
  const { services } = kernel.apiFor('live-score');
  const score = services.get<ScoreService>('score');
  const isMinor = (mode: string) => score.keySignature('C', mode).fifths <= -2;

  const wrong = services
    .get<MusicModesService>('music.modes')
    .listModes()
    .filter(({ name, semitones }) => {
      const hasMinorThird = semitones.includes(MINOR_THIRD) && !semitones.includes(MAJOR_THIRD);
      return isMinor(name) !== hasMinorThird;
    });

  expect(wrong).toEqual([]);
});

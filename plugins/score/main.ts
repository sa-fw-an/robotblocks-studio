import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { DrumsNamesService } from '../drums/services';
import type { MusicSettingsService } from '../music/services';
import { scoreDrum } from './drum-names';
import { keySignature } from './key-signature';
import { meterNumbers } from './measures';
import { pickupOfStack } from './pickup';
import { readScore } from './read-score';
import { writeHeard } from './write-heard';
import type { ScoreService } from './services';

function makeScoreService(api: PluginApi): ScoreService {
  // Without the drums plugin no drum plays, so this full name is never shown.
  const nameOf = (instrument: string) =>
    api.services.find<DrumsNamesService>('drums.names')?.nameOf(instrument) ?? instrument;
  const startingMusic = () =>
    api.services.get<MusicSettingsService>('music.settings').startingMusic();
  return {
    read(project, render) {
      const roundedLine = api.text.find('roundedPitch');
      const score = readScore(project, render, startingMusic(), { nameOf, roundedLine });
      // The exporters list each pitch between two keys at the top of the file; the warning says to look there.
      if (score.rounded.length > 0) api.notify('roundedPitches', { kind: 'warning' });
      return score;
    },
    writeHeard: (notes, pickup) => writeHeard(startingMusic(), notes, pickup, nameOf),
    pickupOf: pickupOfStack,
    placeDrum: (instrument) => scoreDrum(instrument, nameOf),
    keySignature,
    meterNumbers,
  };
}

export default definePlugin({
  start(api) {
    api.services.provide('score', makeScoreService(api));
  },
});

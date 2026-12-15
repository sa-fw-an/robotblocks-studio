import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { DrumsNamesService } from '../drums/services';
import { scoreDrum } from './drum-names';
import { drumOf, drumOfKeyAt, instrumentOf, programOf } from './general-midi';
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
  return {
    read(project, render) {
      const score = readScore(project, render, nameOf, api.text.find('roundedPitch'));
      // The exporters list each pitch between two keys at the top of the file; the warning says to look there.
      if (score.rounded.length > 0) api.notify('roundedPitches', { kind: 'warning' });
      return score;
    },
    writeHeard: (project, notes, pickup) => writeHeard(project, notes, pickup, nameOf),
    pickupOf: pickupOfStack,
    placeDrum: (instrument) => scoreDrum(instrument, nameOf),
    keySignature,
    meterNumbers,
    programOf,
    instrumentOf,
    drumOf,
    drumOfKeyAt,
  };
}

export default definePlugin({
  start(api) {
    api.services.provide('score', makeScoreService(api));
  },
});

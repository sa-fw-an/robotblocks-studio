import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { DrumsNamesService } from '../drums/services';
import { scoreDrum } from './drum-names';
import { keySignature } from './key-signature';
import { pickupOfStack } from './pickup';
import { readScore } from './read-score';
import { writeHeard } from './write-heard';
import type { ScoreService } from './services';

function makeScoreService(api: PluginApi): ScoreService {
  // Without the drums plugin no drum plays, so this full name is never shown.
  const nameOf = (instrument: string) =>
    api.services.find<DrumsNamesService>('drums.names')?.nameOf(instrument) ?? instrument;
  return {
    read: (project, render) => readScore(project, render, nameOf),
    writeHeard: (project, notes, pickup) => writeHeard(project, notes, pickup, nameOf),
    pickupOf: pickupOfStack,
    placeDrum: (instrument) => scoreDrum(instrument, nameOf),
    keySignature,
  };
}

export default definePlugin({
  start(api) {
    api.services.provide('score', makeScoreService(api));
  },
});

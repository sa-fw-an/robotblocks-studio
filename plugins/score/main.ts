import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { DrumsNamesService } from '../drums/services';
import type { MusicSettingsService } from '../music/services';
import { scoreDrum } from './drum-names';
import { drumOf, drumOfKeyAt, instrumentOf, programOf } from './general-midi';
import { keySignature } from './key-signature';
import { meterNumbers } from './measures';
import { pickupOfStack } from './pickup';
import { readScore } from './read-score';
import { writeHeard } from './write-heard';
import type { ScoreService } from './services';

// A program with `forever` is cut here. A text file stays small, so it may be as long as a MIDI file may.
const LONGEST_SECONDS = 600;

function makeScoreService(api: PluginApi): ScoreService {
  // Without the drums plugin no drum plays, so this full name is never shown.
  const nameOf = (instrument: string) =>
    api.services.find<DrumsNamesService>('drums.names')?.nameOf(instrument) ?? instrument;
  const startingMusic = () =>
    api.services.get<MusicSettingsService>('music.settings').startingMusic();
  return {
    async read(project, ctx) {
      const render = await ctx.render({ maxTime: LONGEST_SECONDS });
      const roundedLine = api.text.find('roundedPitch');
      const score = readScore(project, render, startingMusic(), { nameOf, roundedLine });
      // A file with no notes would only puzzle the user, so the export stops and says why.
      if (score.parts.length === 0) {
        api.notify('nothingToSave', { kind: 'warning' });
        return undefined;
      }
      // The exporters list each pitch between two keys at the top of the file; the warning says to look there.
      if (score.rounded.length > 0) api.notify('roundedPitches', { kind: 'warning' });
      return score;
    },
    writeHeard: (notes, pickup) => writeHeard(startingMusic(), notes, pickup, nameOf),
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

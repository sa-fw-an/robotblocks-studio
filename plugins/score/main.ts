import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import recordNotationBlock from './blocks/record-notation';
import { messagesBefore, startHeardRun } from './heard-run';
import type { DrumsNamesService } from '../drums/services';
import type { MusicSettingsService } from '../music/services';
import { scoreDrum } from './drum-names';
import { drumOf, drumOfKeyAt, instrumentOf, programOf } from './general-midi';
import { keySignature } from './key-signature';
import { hasLyrics } from './lyrics';
import { meterNumbers } from './measures';
import { pickupOfStack } from './pickup';
import { readScore } from './read-score';
import { readSungNotes } from './sung-notes';
import { writeHeard } from './write-heard';
import type { Score, ScoreService } from './services';

// A program with `forever` is cut here. A text file stays small, so it may be as long as a MIDI file may.
const LONGEST_SECONDS = 600;

// With no notes there is nothing to save, so the save stops and says why, by `emptyKey`.
// The files list each pitch between two keys at the top; the warning says to look there.
function checkScore(api: PluginApi, score: Score, emptyKey: string): Score | undefined {
  if (score.parts.length === 0) {
    api.notify(emptyKey, { kind: 'warning' });
    return undefined;
  }
  if (score.rounded.length > 0) api.notify('roundedPitches', { kind: 'warning' });
  return score;
}

function makeScoreService(api: PluginApi): ScoreService {
  const heardRun = startHeardRun(api);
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
      return checkScore(api, score, 'nothingToSave');
    },
    readWhenHeard(runTime, use) {
      if (api.engine.isRendering() || api.time.isSkipped(runTime)) return;
      // Waiting until the run time is heard, then for the messages already sent, lets every
      // thread's notes before it arrive first.
      api.time.bookVisual(runTime, () => {
        queueMicrotask(() => {
          const played = { bookings: [], messages: messagesBefore(heardRun, runTime) };
          const words = { nameOf, roundedLine: api.text.find('roundedPitch') };
          const score = readScore(api.program.read(), played, startingMusic(), words);
          const checked = checkScore(api, score, 'nothingPlayedYet');
          if (checked !== undefined) use(checked);
        });
      });
    },
    writeHeard: (notes, pickup) => writeHeard(startingMusic(), notes, pickup, nameOf),
    pickupOf: pickupOfStack,
    hasLyrics,
    readSungNotes: (readProject) => readSungNotes(readProject, startingMusic().meter),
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
  blocks: [recordNotationBlock],
  messages: ['recordingStarted'],
  start(api) {
    api.services.provide('score', makeScoreService(api));
  },
});

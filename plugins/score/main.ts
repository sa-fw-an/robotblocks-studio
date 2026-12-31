import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import recordNotationBlock from './blocks/record-notation';
import { messagesBefore, startHeardRun } from './heard-run';
import type { DrumsNamesService } from '../drums/services';
import type { MusicSettingsService } from '../music/services';
import type { SoundNamesService } from '../sound/services';
import { drumOf, drumOfKeyAt, instrumentOf, programOf } from './general-midi';
import { keySignature } from './key-signature';
import { hasLyrics } from './lyrics';
import { meterNumbers } from './measures';
import { pickupOfStack } from './pickup';
import { readChange } from './played-changes';
import { readScore } from './read-score';
import { scoreDrum } from './score-drum';
import { readSungNotes } from './sung-notes';
import { makeWaitCounter } from './waits';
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

function startingMusic(api: PluginApi) {
  return api.services.get<MusicSettingsService>('music.settings').startingMusic();
}

function makeScoreService(api: PluginApi): ScoreService {
  const heardRun = startHeardRun(api);
  const drumNames = () => api.services.find<DrumsNamesService>('drums.names');
  const drums = () => drumNames()?.listWritten() ?? [];
  const instruments = () => api.services.get<SoundNamesService>('sound.names').listPrograms();
  const writeDrum = (instrument: string) => scoreDrum(instrument, drumNames());
  return {
    async read(project, ctx, bars = 'own') {
      const render = await ctx.render({ maxTime: LONGEST_SECONDS });
      const writing = { writeDrum, roundedLine: api.text.find('roundedPitch'), bars };
      const score = readScore(project, render, startingMusic(api), writing);
      return checkScore(api, score, 'nothingToSave');
    },
    readWhenHeard(runTime, use, bars = 'own') {
      if (api.engine.isRendering() || api.time.isSkipped(runTime)) return;
      // Waiting until the run time is heard, then for the messages already sent, lets every
      // thread's notes before it arrive first.
      api.time.bookVisual(runTime, () => {
        queueMicrotask(() => {
          const played = { bookings: [], messages: messagesBefore(heardRun, runTime) };
          const writing = { writeDrum, roundedLine: api.text.find('roundedPitch'), bars };
          const score = readScore(api.program.read(), played, startingMusic(api), writing);
          const checked = checkScore(api, score, 'nothingPlayedYet');
          if (checked !== undefined) use(checked);
        });
      });
    },
    writeHeard: (notes, pickup) => writeHeard(startingMusic(api), notes, pickup, writeDrum),
    readChange,
    pickupOf: pickupOfStack,
    countWaits: makeWaitCounter,
    hasLyrics,
    readSungNotes: (readProject) => readSungNotes(readProject, startingMusic(api).meter),
    placeDrum: writeDrum,
    keySignature,
    meterNumbers,
    programOf: (instrument) => programOf(instruments(), instrument),
    instrumentOf: (program) => instrumentOf(instruments(), program),
    drumOf: (key) => drumOf(drums(), key),
    drumOfKeyAt: (key, placed) => drumOfKeyAt(drums(), key, placed),
  };
}

export default definePlugin({
  blocks: [recordNotationBlock],
  messages: ['recordingStarted'],
  start(api) {
    api.services.provide('score', makeScoreService(api));
  },
});

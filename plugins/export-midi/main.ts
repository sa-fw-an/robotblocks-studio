import { definePlugin } from '@rbs/plugin-api';
import type { MusicSettingsService, StartingMusic } from '../music/services';
import type { MeterNumbers, ScoreService } from '../score/services';
import { keyChangesIn } from './key-changes';
import { countTooHigh } from './sound-tracks';
import { writeMidi } from './write-midi';
import type { StartTiming } from './write-midi';

// A program with `forever` is cut here. A MIDI file stays small, so it may be as long as a WAV may.
const LONGEST_SECONDS = 600;

function startTimingOf(music: StartingMusic, meterNumbers: MeterNumbers): StartTiming {
  const { top, bottom } = meterNumbers(music.meter);
  return { quartersPerMinute: music.tempo, meter: { numerator: top, denominator: bottom } };
}

export default definePlugin({
  exporters: [
    {
      name: 'midi',
      label: 'export-midi.label',
      extension: 'mid',
      mimeType: 'audio/midi',
      async run(_project, ctx) {
        const render = await ctx.render({ maxTime: LONGEST_SECONDS });
        const score = ctx.api.services.get<ScoreService>('score');
        const music = ctx.api.services.get<MusicSettingsService>('music.settings').startingMusic();
        const keys = keyChangesIn(music, render.messages, score);
        const drumKeyOf = (instrument: string) => score.placeDrum(instrument).midiKey;
        const fromScore = {
          keys,
          drumKeyOf,
          programOf: (instrument: string) => score.programOf(instrument),
          meterNumbers: score.meterNumbers,
        };
        const file = writeMidi(render, startTimingOf(music, score.meterNumbers), fromScore);
        const tooHigh = countTooHigh(render.bookings);
        if (tooHigh > 0) {
          ctx.api.notify('tooHigh', { kind: 'warning', values: { count: String(tooHigh) } });
        } else if (file === undefined) {
          // A file with no notes would only puzzle the user, so the export stops and says why.
          ctx.api.notify('nothingToSave', { kind: 'warning' });
        }
        return file;
      },
    },
  ],
});

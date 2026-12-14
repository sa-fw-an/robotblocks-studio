import { definePlugin } from '@rbs/plugin-api';
import type { Project } from '@rbs/plugin-api';
import type { ScoreService } from '../score/services';
import { readMeter } from './conductor';
import type { Meter } from './conductor';
import { keyChangesIn } from './key-changes';
import { writeMidi } from './write-midi';
import type { StartTiming } from './write-midi';

// The music plugin's tempo and meter settings start at these.
const MUSIC_START_TEMPO = 90;
const MUSIC_START_METER: Meter = { numerator: 4, denominator: 4 };
// A program with `forever` is cut here. A MIDI file stays small, so it may be as long as a WAV may.
const LONGEST_SECONDS = 600;
// The bookings that make a sound: a note or a drum hit.
const SOUNDS = ['sound.note', 'sound.hit'];

// The project keeps the music plugin's settings by owner; they are another plugin's data, so they are checked.
function startTimingOf(project: Project): StartTiming {
  const music = project.settings['music'] ?? {};
  const tempo = music['tempo'];
  const meter = music['meter'];
  return {
    quartersPerMinute: typeof tempo === 'number' ? tempo : MUSIC_START_TEMPO,
    meter: (typeof meter === 'string' ? readMeter(meter) : undefined) ?? MUSIC_START_METER,
  };
}

export default definePlugin({
  exporters: [
    {
      name: 'midi',
      label: 'export-midi.label',
      extension: 'mid',
      mimeType: 'audio/midi',
      async run(project, ctx) {
        const render = await ctx.render({ maxTime: LONGEST_SECONDS });
        // An empty file would only puzzle the user, so the export stops and says why.
        if (!render.bookings.some((booking) => SOUNDS.includes(booking.name))) {
          ctx.api.notify('nothingToSave', { kind: 'warning' });
          throw new Error('The project plays no sound');
        }
        const score = ctx.api.services.get<ScoreService>('score');
        const keys = keyChangesIn(project, render.messages, score);
        const drumKeyOf = (instrument: string) => score.placeDrum(instrument).midiKey;
        const fromScore = { keys, drumKeyOf, meterNumbers: score.meterNumbers };
        return writeMidi(render, startTimingOf(project), fromScore);
      },
    },
  ],
});

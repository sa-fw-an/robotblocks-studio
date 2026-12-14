import { definePlugin } from '@rbs/plugin-api';
import type { SoundRenderService } from '../sound/services';
import { writeWav } from './wav-file';

// CD quality, the rate most music programs expect.
const SAMPLE_RATE = 44100;
// The last notes and effects fade out in this tail.
const TAIL_SECONDS = 1.5;
// The offline renderer holds the whole song in memory, so a WAV is cut at 10 minutes on
// computers and 3 minutes on phones and tablets. A `forever` program is cut there too.
const COMPUTER_LONGEST_SECONDS = 600;
const TOUCH_LONGEST_SECONDS = 180;
// The bookings that make a sound: a note or a drum hit.
const SOUNDS = ['sound.note', 'sound.hit'];

// A finger as the main pointer means a phone or a tablet.
function longestSeconds(): number {
  return matchMedia('(pointer: coarse)').matches ? TOUCH_LONGEST_SECONDS : COMPUTER_LONGEST_SECONDS;
}

export default definePlugin({
  exporters: [
    {
      name: 'wav',
      label: 'export-wav.label',
      extension: 'wav',
      mimeType: 'audio/wav',
      // One render finds what plays and how long; the sound plugin then plays exactly those bookings offline.
      async run(_project, ctx) {
        const longest = longestSeconds();
        const render = await ctx.render({ maxTime: longest });
        const bookings = render.bookings.filter((booking) => booking.name.startsWith('sound.'));
        // A silent file would only puzzle the user, so the export stops and says why.
        if (!bookings.some((booking) => SOUNDS.includes(booking.name))) {
          ctx.api.notify('nothingToSave', { kind: 'warning' });
          throw new Error('The project plays no sound');
        }
        const seconds = Math.min(render.endTime + TAIL_SECONDS, longest);
        const renderer = ctx.api.services.get<SoundRenderService>('sound.render');
        return writeWav(await renderer.renderOffline(bookings, seconds, SAMPLE_RATE));
      },
    },
  ],
});

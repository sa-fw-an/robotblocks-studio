import { definePlugin } from '@rbs/plugin-api';
import type { ExportCtx } from '@rbs/plugin-api';
import { LiveLight } from './live-light';
import { followRuns, recordLive, stopRecording } from './live-recording';
import { longestSeconds } from './longest-seconds';
import { renderWav } from './render-wav';
import { isSound, TAIL_SECONDS } from './sound-pieces';

// Among the plugin pieces at the toolbar's end, after the video's Record (700).
const LIGHT_ORDER = 710;
// One headless render finds what plays and how long; the sound plugin then plays exactly those bookings offline.
async function makeWav(ctx: ExportCtx): Promise<Blob | undefined> {
  const longest = longestSeconds();
  const render = await ctx.render({ maxTime: longest });
  const bookings = render.bookings.filter((booking) => booking.name.startsWith('sound.'));
  // A silent file would only puzzle the user, so the export stops and says why.
  if (!bookings.some(isSound)) {
    ctx.api.notify('nothingToSave', { kind: 'warning' });
    return undefined;
  }
  return renderWav(ctx, bookings, Math.min(render.endTime + TAIL_SECONDS, longest));
}

export default definePlugin({
  exporters: [
    {
      name: 'wav',
      label: 'export-wav.label',
      extension: 'wav',
      mimeType: 'audio/wav',
      run: (_project, ctx) => makeWav(ctx),
    },
  ],
  projectMenuItems: [
    {
      name: 'record',
      label: 'export-wav.live.label',
      help: 'export-wav.live.help',
      icon: 'record',
      act: (api) => void recordLive(api),
    },
  ],
  pieces: [
    {
      name: 'live',
      space: 'toolbar.end',
      order: LIGHT_ORDER,
      label: 'export-wav.live.recording',
      view: LiveLight,
    },
  ],
  start(api) {
    followRuns(api);
  },
  stop(api) {
    stopRecording(api);
  },
});

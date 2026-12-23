import type { ExportCtx } from '@rbs/plugin-api';
import type { StagePictureService } from '../stage/services';
import { renderVideoSound } from './video-sound';
import { writeMp4 } from './write-mp4';

/** The video's width in pixels: the stage's own 4:3 shape. H.264 needs even sizes. */
export const VIDEO_WIDTH = 960;
/** The video's height in pixels. */
export const VIDEO_HEIGHT = 720;
// The last picture stays a moment, and the last notes and effects fade out, as in the WAV export.
const TAIL_SECONDS = 1.5;
// The whole video is held in memory, so it is cut at 10 minutes on computers and
// 3 minutes on phones and tablets. A `forever` program is cut there too.
const COMPUTER_LONGEST_SECONDS = 600;
const TOUCH_LONGEST_SECONDS = 180;

// A finger as the main pointer means a phone or a tablet.
function longestSeconds(): number {
  return matchMedia('(pointer: coarse)').matches ? TOUCH_LONGEST_SECONDS : COMPUTER_LONGEST_SECONDS;
}

function makeVideoCanvas() {
  const canvas = new OffscreenCanvas(VIDEO_WIDTH, VIDEO_HEIGHT);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('This browser cannot draw on a canvas');
  return { canvas, context };
}

/** Makes an MP4 video of one headless render: the stage as live play shows it, 30 times a second, with the sound if there is any. Gives back `undefined` when the user cancels. */
export async function makeVideo(ctx: ExportCtx): Promise<Uint8Array | undefined> {
  const { canEncode } = await import('mediabunny');
  if (!(await canEncode('avc'))) {
    ctx.api.announce('cannotEncode', 'assertive');
    throw new Error('This browser cannot encode H.264 video');
  }
  const longest = longestSeconds();
  const render = await ctx.render({ maxTime: longest });
  const seconds = Math.min(render.endTime + TAIL_SECONDS, longest);
  const sound = await renderVideoSound(ctx, render.bookings, seconds);
  const { canvas, context } = makeVideoCanvas();
  const stage = ctx.api.services.get<StagePictureService>('stage.picture');
  const film = await stage.startFilm(render.bookings, {
    context,
    width: VIDEO_WIDTH,
    height: VIDEO_HEIGHT,
  });
  return writeMp4(ctx, { canvas, film, seconds, sound });
}

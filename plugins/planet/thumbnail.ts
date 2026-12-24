import type { Booking, PluginApi, Project } from '@rbs/plugin-api';
import type { StagePictureService } from '../stage/services';
import { bytesToBase64 } from '@rbs/plugin-api';

// A small picture with the stage's own shape, 4 by 3.
const THUMBNAIL_WIDTH = 240;
const THUMBNAIL_HEIGHT = 180;
// A project that runs longer, or forever, is cut here, and the picture shows what the stage held then.
const RENDER_SECONDS = 10;
// The server takes no bigger picture than this, as a data URL.
const MOST_THUMBNAIL_CHARS = 150_000;

// A stage with nothing drawn makes an empty picture, which says less than the project's blocks do.
function hasDrawing(stage: StagePictureService, bookings: readonly Booking[]): boolean {
  if (bookings.some((booking) => booking.name === 'stage.costume')) return true;
  const { drawings, sprites } = stage.pictureAfter(bookings);
  // A shown picture is a sprite in the scene; a turtle alone is an actor, and says nothing.
  return drawings.length > 0 || sprites.some(({ sprite }) => sprite.layer === 'scene');
}

/** A small PNG of what the stage shows at the end of a project, or 10 seconds into a longer one, as a data URL. Null with no stage, with nothing drawn, or when the picture is too big. */
export async function makeThumbnail(api: PluginApi, project: Project): Promise<string | null> {
  const stage = api.services.find<StagePictureService>('stage.picture');
  if (stage === undefined) return null;
  const render = await api.engine.renderHeadless(project, { maxTime: RENDER_SECONDS });
  if (!hasDrawing(stage, render.bookings)) return null;
  const canvas = new OffscreenCanvas(THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT);
  const context = canvas.getContext('2d');
  if (context === null) return null;
  const size = { width: THUMBNAIL_WIDTH, height: THUMBNAIL_HEIGHT };
  await stage.paint(render.bookings, { context, ...size }, render.endTime);
  const picture = await canvas.convertToBlob({ type: 'image/png' });
  const bytes = new Uint8Array(await picture.arrayBuffer());
  const dataUrl = `data:image/png;base64,${bytesToBase64(bytes)}`;
  return dataUrl.length <= MOST_THUMBNAIL_CHARS ? dataUrl : null;
}

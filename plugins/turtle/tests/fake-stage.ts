import type { Value } from '@rbs/plugin-api';
import type {
  StageColor,
  StageDrawing,
  StageEdges,
  StageService,
  StageSprite,
} from '../../stage/services';

/** One thing a plugin booked on the fake stage, with the run time it was booked for. */
type StageBooking =
  | { at: number; kind: 'draw'; drawing: StageDrawing }
  | { at: number; kind: 'showSprite'; id: string; sprite: StageSprite }
  | { at: number; kind: 'hideSprite'; id: string };

/** A stage service that draws nothing: it only records each booking and its time (12 §7). */
export type FakeStage = StageService & { bookings: StageBooking[] };

const TEST_EDGES: StageEdges = { left: -200, right: 200, top: 150, bottom: -150 };
const FAKE_SHADE = 50;
const FAKE_GREY = 100;

// Like the real stage: a number is a hue, a colour value is kept, anything else is not a colour.
function readFakeColor(value: Value): StageColor | undefined {
  if (typeof value === 'number') return { hue: value, shade: FAKE_SHADE, grey: FAKE_GREY };
  if (typeof value !== 'object') return undefined;
  const { hue, shade, grey } = value;
  if (typeof hue !== 'number' || typeof shade !== 'number' || typeof grey !== 'number') {
    return undefined;
  }
  return { hue, shade, grey };
}

export function makeFakeStage(edges: StageEdges = TEST_EDGES): FakeStage {
  const bookings: StageBooking[] = [];
  return {
    bookings,
    draw(at, drawing) {
      bookings.push({ at, kind: 'draw', drawing });
    },
    showSprite(at, id, sprite) {
      bookings.push({ at, kind: 'showSprite', id, sprite });
    },
    hideSprite(at, id) {
      bookings.push({ at, kind: 'hideSprite', id });
    },
    edges: () => edges,
    readColor: readFakeColor,
    // Red is the hue, green the shade and blue the grey, so a test can see which part was read.
    colorToRgb: ({ hue, shade, grey }) => ({ red: hue, green: shade, blue: grey }),
  };
}

/** Every drawing booked so far, oldest first. */
export function drawingsOn(stage: FakeStage): StageDrawing[] {
  return stage.bookings.flatMap((booking) => (booking.kind === 'draw' ? [booking.drawing] : []));
}

/** The points of every line booked so far, oldest first. */
export function linesOn(stage: FakeStage) {
  return drawingsOn(stage).flatMap((drawing) => (drawing.kind === 'line' ? [drawing.points] : []));
}

/** The newest sprite booking, which says where the turtle shows now. */
export function lastSpriteOn(stage: FakeStage): StageSprite | undefined {
  const shown = stage.bookings.flatMap((booking) =>
    booking.kind === 'showSprite' ? [booking.sprite] : [],
  );
  return shown.at(-1);
}

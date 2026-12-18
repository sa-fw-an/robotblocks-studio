import type { Value } from '@rbs/plugin-api';
import type {
  StageColor,
  StageDrawing,
  StageEdges,
  StagePoint,
  StagePointerService,
  StageService,
  StageSprite,
  StageSpriteEffect,
  StageSpritesService,
} from '../../stage/services';

/** One thing a plugin booked on the fake stage, with the run time it was booked for. */
type StageBooking =
  | { at: number; kind: 'draw'; drawing: StageDrawing }
  | { at: number; kind: 'showSprite'; id: string; sprite: StageSprite }
  | { at: number; kind: 'hideSprite'; id: string }
  | { at: number; kind: 'effect'; id: string; effect: StageSpriteEffect };

/** A stage service that draws nothing: it only records each booking and its time, and each sprite placed at once. */
export type FakeStage = StageService & {
  bookings: StageBooking[];
  placed: { id: string; at: StagePoint }[];
};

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
    placed: [],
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

/** The `stage.pointer` service of a stage no one points at: nothing is ever clicked. */
export const OFF_STAGE_POINTER: StagePointerService = {
  read: () => undefined,
  listen: () => () => undefined,
  letDrag: () => () => undefined,
  colorAt: () => ({ hue: 0, shade: 100, grey: 0 }),
  rgbAt: () => ({ red: 255, green: 255, blue: 255 }),
};

/** The `stage.sprites` service on a fake stage: each effect is recorded with the rest, and a sprite is found from the bookings. */
export function makeFakeSprites(stage: FakeStage): StageSpritesService {
  return {
    setCostume: () => undefined,
    playEffect(at, id, effect) {
      stage.bookings.push({ at, kind: 'effect', id, effect });
    },
    placeNow(id, at) {
      stage.placed.push({ id, at });
    },
    findSprite(id) {
      let found: StageSprite | undefined;
      for (const booking of stage.bookings) {
        if (booking.kind === 'showSprite' && booking.id === id) found = booking.sprite;
        if (booking.kind === 'hideSprite' && booking.id === id) found = undefined;
      }
      return found;
    },
  };
}

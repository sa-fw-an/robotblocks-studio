import type { Booking, Value } from '@rbs/plugin-api';
import type { StageContext } from './paint-drawing';

/** A point on the stage in stage units, not pixels: the origin is in the middle and y goes up. */
export type StagePoint = { x: number; y: number };

/** A colour as three numbers, each 0 to 100: hue goes round the colour wheel, shade from black to white, grey from grey to full colour. */
export type StageColor = { hue: number; shade: number; grey: number };

/** How a line is drawn. `translucency` is 0 (solid) to 100 (see-through). */
export type StagePen = { color: StageColor; translucency: number; size: number };

/** One change to the drawing, booked at a run time. `owner` is an id the caller picks for what drew it, like a turtle's stack. */
export type StageDrawing =
  // A line through these points. Arcs and curves are sent as many short steps. A growing line shows over the
  // drawing until its owner's next drawing takes its place, so a line can grow without piling up pieces.
  | {
      kind: 'line';
      points: readonly StagePoint[];
      pen: StagePen;
      owner?: string;
      isGrowing?: boolean;
    }
  // A shape filled in, as one or more parts. An open part is closed from its last point to its first.
  | {
      kind: 'fill';
      parts: readonly (readonly StagePoint[])[];
      color: StageColor;
      translucency: number;
      owner?: string;
    }
  // `heading` is in degrees, clockwise from up; `size` is in stage units.
  | {
      kind: 'text';
      at: StagePoint;
      text: string;
      heading: number;
      font: string;
      size: number;
      pen: StagePen;
      owner?: string;
    }
  // Clears the drawing, but not the background. With an owner, it takes away only that owner's drawings.
  | { kind: 'clear'; owner?: string };

/** Where a sprite sits: `scene` sprites, like shown pictures, are painted under `actor` sprites, like turtles. */
export type StageSpriteLayer = 'scene' | 'actor';

/** A picture that moves over the drawing, like a turtle. The stage only draws it: it has no idea what it is. */
export type StageSprite = {
  // A picture the plugin ships, imported in its main.ts so it has a hashed URL.
  image: string;
  at: StagePoint;
  heading: number;
  size: number;
  layer: StageSpriteLayer;
};

/** A short change in how a sprite looks, over `seconds` of run time from when it is booked: `grow` swells it and back, `rise` floats it up as it fades away. A screen set to reduce motion brightens a `grow` instead, and shows no `rise`. */
export type StageSpriteEffect = { kind: 'grow' | 'rise'; seconds: number };

/** An effect on a sprite, with the run time it started. */
export type StageStartedEffect = { effect: StageSpriteEffect; startedAt: number };

/** A sprite as the stage shows it, with the run time its picture first showed, so an animated GIF plays from its first frame then, and its newest effect. */
export type StageShownSprite = {
  sprite: StageSprite;
  shownAt: number;
  effect?: StageStartedEffect;
};

/** What the stage records in a headless render instead of drawing, by booking name, so exporters see the same picture as live play. */
export type StageBookings = {
  'stage.drawing': StageDrawing;
  'stage.sprite': { id: string; sprite: StageSprite };
  'stage.spriteHidden': { id: string };
  'stage.background': StageColor;
  // `none`, `cartesian`, `polar` or `cartesian-polar`.
  'stage.grid': string;
  'stage.rowGrid': StageRowGrid;
  // How far the view moved, in stage units.
  'stage.scroll': StagePoint;
  // Null puts the sprite back in its own picture.
  'stage.costume': { id: string; costume: StageCostume | null };
  'stage.effect': { id: string; effect: StageSpriteEffect };
};

/** The name of one booking the stage records. */
export type StageBookingName = keyof StageBookings;

/** The edges of the stage, in stage units. */
export type StageEdges = { left: number; right: number; top: number; bottom: number };

/** The `stage` service: draw on the one shared picture, in time with the sound. */
export type StageService = {
  /** Books a change to the drawing at a run time, so it shows with the sounds booked then. */
  draw(at: number, drawing: StageDrawing): void;
  /** Books where a sprite is, by an id the caller picks. The first booking for an id shows it. */
  showSprite(at: number, id: string, sprite: StageSprite): void;
  /** Books taking a sprite off the stage. */
  hideSprite(at: number, id: string): void;
  /** The edges of the stage, so a turtle can wrap round or stop at the edge. */
  edges(): StageEdges;
  /** Reads a value as a colour: a number is a hue, text like `#ff0000` is read, a colour value is kept. Undefined when it isn't one. */
  readColor(value: Value): StageColor | undefined;
  /** The screen colour of a colour, each of red, green and blue 0 to 255. */
  colorToRgb(color: StageColor): { red: number; green: number; blue: number };
};

/** What the stage shows at the end of a render: the picture a picture exporter saves. */
export type StageEndPicture = {
  // The "default background" setting when no block set one.
  background: StageColor;
  grid: 'none' | 'cartesian' | 'polar' | 'cartesian-polar' | StageRowGrid;
  // The stage point in the middle of the view, moved by `scroll`.
  middle: StagePoint;
  // Every line, fill and text since the last clear, oldest first.
  drawings: StageDrawing[];
  sprites: StageShownSprite[];
};

/** A canvas to paint the stage on, with its size in pixels. */
export type StageCanvas = {
  // A browser canvas's 2D context, or anything with the same drawing calls.
  context: StageContext;
  width: number;
  height: number;
};

/** The `stage.picture` service: the stage's own picture rules, so a picture exporter saves what Play shows. */
export type StagePictureService = {
  /** The CSS colour, like `#ff0068`, of a stage colour. */
  colorToCss(color: StageColor): string;
  /** What the stage shows after a render's bookings, from a fresh start. Other plugins' bookings are skipped. */
  pictureAfter(bookings: readonly Booking[]): StageEndPicture;
  /** Paints what the stage shows after a render's bookings onto a canvas, sprites included, as the stage piece does at run time `endTime`. */
  paint(bookings: readonly Booking[], canvas: StageCanvas, endTime: number): Promise<void>;
  /** What the stage shows on screen now, as a copy, so an exporter can save the stage as it is. */
  pictureNow(): StageEndPicture;
  /** Paints what the stage shows on screen now onto a canvas, sprites included, as they show at the run time now. */
  paintNow(canvas: StageCanvas): Promise<void>;
  /** Starts a film of a render's bookings on a canvas, for a video. Sprite pictures load first. */
  startFilm(bookings: readonly Booking[], canvas: StageCanvas): Promise<StageFilm>;
};

/** The stage of one render over time, painted frame by frame onto one canvas. */
export type StageFilm = {
  /** Paints the stage as live play shows it at this run time. Each call must be at a later run time than the last. */
  paintAt(runTime: number): void;
};

/** A picture a sprite wears instead of its own, like a turtle's avatar. `size` is its width in stage units. */
export type StageCostume = { image: string; size: number };

/** The `stage.sprites` service: what other plugins may do with sprites they didn't book, like a turtle's. */
export type StageSpritesService = {
  /** Books dressing a sprite in another picture by its id, or back in its own picture with undefined. */
  setCostume(at: number, id: string, costume: StageCostume | undefined): void;
  /** Books a short effect on a sprite by its id, like a turtle swelling as it plays. It replaces the sprite's effect before; moving the sprite keeps it. */
  playEffect(at: number, id: string, effect: StageSpriteEffect): void;
  /** Where a sprite was last booked, so a plugin can put things beside it. Undefined when it isn't on the stage. */
  findSprite(id: string): StageSprite | undefined;
  /** Moves a shown sprite on screen at once, not at a run time, for a place chosen while stopped, like undoing a drag. */
  placeNow(id: string, at: StagePoint): void;
};

/** Something the pointer did on the stage. `sprite` is the id of the sprite under it, like `turtle.s1`, if any. */
export type StagePointerEvent = {
  kind: 'down' | 'up' | 'click' | 'enterSprite' | 'leaveSprite';
  at: StagePoint;
  sprite: string | undefined;
};

/** The `stage.pointer` service: the pointer over the stage, for the sensors plugin's blocks. */
export type StagePointerService = {
  /** Where the pointer is, or was last on the stage, in stage units, and whether a button is down; undefined before it came. */
  read(): { at: StagePoint; isDown: boolean } | undefined;
  /** Hears each pointer event on the stage as it happens. Gives back a function that stops listening. */
  listen(hear: (event: StagePointerEvent) => void): () => void;
  /** Lets the user drag a sprite by its id while `canDrag` says yes, on screen only, with a grab cursor over it; a drag is not a click.
   * `dropped` hears where the sprite was let go. Gives back a function that stops it. */
  letDrag(
    canDrag: (sprite: string) => boolean,
    dropped: (sprite: string, at: StagePoint) => void,
  ): () => void;
  /** The colour of the picture at a point, for `pixel-color`. */
  colorAt(at: StagePoint): StageColor;
  /** The screen red, green and blue (each 0 to 255) of the picture at a point, a see-through pixel blended with the background. */
  rgbAt(at: StagePoint): { red: number; green: number; blue: number };
};

/** Which edge of the view a grid mark is held to. Its x is measured from that edge, so it stays in view after `scroll`. */
export type StageEdgeSide = 'left' | 'right';

/** Words, a box or a shape in a row grid, all filled in one colour. */
export type StageGridMark =
  // Sits on its baseline at `at`. Words by the left edge start there; words by the right edge end there.
  | {
      kind: 'text';
      edge: StageEdgeSide;
      at: StagePoint;
      text: string;
      size: number;
      color: StageColor;
    }
  // A rectangle around `at`, behind words, so lines don't run through them.
  | {
      kind: 'box';
      edge: StageEdgeSide;
      at: StagePoint;
      width: number;
      height: number;
      color: StageColor;
    }
  // SVG path data in stage units, y going up, like `M 0 0 L 10 0 L 10 10 Z`.
  | { kind: 'shape'; edge: StageEdgeSide; path: string; color: StageColor };

/** A grid of lines across the whole view at fixed heights, with marks held to its edges, like a staff another plugin draws. */
export type StageRowGrid = {
  rows: readonly { y: number; color: StageColor; width: number }[];
  // Painted in this order, after the rows.
  marks: readonly StageGridMark[];
};

/** A grid another plugin offers in the stage window's View menu. `name` is a full name, like `music.treble`. */
export type StageGridChoice = { name: string; words: () => string; grid: () => StageRowGrid };

/** Grids another plugin offers in the View menu, under one heading. `words` give the current language's words. */
export type StageGridOffer = { heading: () => string; choices: readonly StageGridChoice[] };

/** The `stage.grids` service: grids other plugins make, shown in place of the stage's own grid. */
export type StageGridsService = {
  /** Books showing a row grid at a run time. A `show-grid` block puts the stage's own grid back. */
  showRowGrid(at: number, grid: StageRowGrid): void;
  /** Lists more grids in the stage window's View menu, after the stage's own. Call it in `start`. */
  offerGrids(offer: StageGridOffer): void;
};

/** An on/off choice another plugin adds to the stage window's View menu. `name` is a full name, like `turtle.wrap`; `words` gives the current language's words. */
export type StageViewSwitch = {
  name: string;
  words: () => string;
  isOn: () => boolean;
  press: () => void;
};

/** The `stage.viewMenu` service: more in the stage window's View menu, so its header stays short. */
export type StageViewMenuService = {
  /** Adds an on/off choice to the View menu, ticked while `isOn` says yes. Call it in `start`. */
  offerSwitch(offered: StageViewSwitch): void;
};

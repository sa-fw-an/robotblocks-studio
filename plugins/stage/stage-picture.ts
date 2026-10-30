import type {
  StageColor,
  StageCostume,
  StageDrawing,
  StagePoint,
  StageRowGrid,
  StageSprite,
} from './services';

/** The grids the stage can show behind the drawing (11 §5.2). */
export const GRID_KINDS = ['none', 'cartesian', 'polar', 'cartesian-polar'] as const;
export type GridKind = (typeof GRID_KINDS)[number];

/** The grid the stage shows: one of its own, or a row grid another plugin gave. */
export type StageGrid = GridKind | StageRowGrid;

/** What is on the stage now. Only booked changes that are due, and Play's reset, change it (07 §5). */
export type StagePicture = {
  // Undefined shows the "default background" setting.
  background: StageColor | undefined;
  grid: StageGrid;
  // The stage point in the middle of the view, moved by `scroll`.
  middle: StagePoint;
  // Every line, fill and text since the last clear, oldest first.
  drawings: StageDrawing[];
  sprites: Map<string, StageSprite>;
  // Pictures some sprites wear instead of their own, by sprite id.
  costumes: Map<string, StageCostume>;
  // Goes up whenever the whole picture must be painted again, not just its newest drawings.
  repaintCount: number;
  listeners: Set<() => void>;
  isChangeQueued: boolean;
};

export function makePicture(): StagePicture {
  return {
    background: undefined,
    grid: 'none',
    middle: { x: 0, y: 0 },
    drawings: [],
    sprites: new Map(),
    costumes: new Map(),
    repaintCount: 0,
    listeners: new Set(),
    isChangeQueued: false,
  };
}

// Many changes fall due in one screen frame; listeners hear about them once, so it paints once.
function changed(picture: StagePicture): void {
  if (picture.isChangeQueued) return;
  picture.isChangeQueued = true;
  queueMicrotask(() => {
    picture.isChangeQueued = false;
    for (const listener of picture.listeners) listener();
  });
}

function changedWhole(picture: StagePicture): void {
  picture.repaintCount += 1;
  changed(picture);
}

/** Calls `listener` once after each batch of changes. Gives back a function that stops it. */
export function listenToPicture(picture: StagePicture, listener: () => void): () => void {
  picture.listeners.add(listener);
  return () => {
    picture.listeners.delete(listener);
  };
}

export function addDrawing(picture: StagePicture, drawing: StageDrawing): void {
  if (drawing.kind === 'clear') {
    picture.drawings = [];
    changedWhole(picture);
    return;
  }
  picture.drawings.push(drawing);
  changed(picture);
}

export function setBackground(picture: StagePicture, color: StageColor | undefined): void {
  picture.background = color;
  changedWhole(picture);
}

export function setGrid(picture: StagePicture, grid: StageGrid): void {
  picture.grid = grid;
  changedWhole(picture);
}

export function setMiddle(picture: StagePicture, middle: StagePoint): void {
  picture.middle = middle;
  changedWhole(picture);
}

export function placeSprite(picture: StagePicture, id: string, sprite: StageSprite): void {
  picture.sprites.set(id, sprite);
  changed(picture);
}

export function removeSprite(picture: StagePicture, id: string): void {
  picture.sprites.delete(id);
  changed(picture);
}

export function setCostume(
  picture: StagePicture,
  id: string,
  costume: StageCostume | undefined,
): void {
  if (costume === undefined) picture.costumes.delete(id);
  else picture.costumes.set(id, costume);
  changed(picture);
}

/** Every sprite as it shows, each in its costume if it wears one, in the order they are painted. */
export function dressedSprites(picture: StagePicture): StageSprite[] {
  return [...picture.sprites].map(([id, sprite]) => {
    const costume = picture.costumes.get(id);
    return costume === undefined ? sprite : { ...sprite, ...costume };
  });
}

/** Play's fresh start: no sprites, and unless "keep drawing" is on, an empty drawing (06 §3). */
export function resetPicture(picture: StagePicture, isKeepingDrawing: boolean): void {
  picture.sprites.clear();
  picture.costumes.clear();
  if (!isKeepingDrawing) {
    picture.drawings = [];
    picture.background = undefined;
    picture.middle = { x: 0, y: 0 };
  }
  changedWhole(picture);
}

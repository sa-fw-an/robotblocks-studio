import type {
  StageColor,
  StageCostume,
  StageDrawing,
  StagePoint,
  StageRowGrid,
  StageSprite,
  StageSpriteEffect,
  StageSpriteLayer,
  StageStartedEffect,
} from './services';

/** The grids the stage can show behind the drawing. */
export const GRID_KINDS = ['none', 'cartesian', 'polar', 'cartesian-polar'] as const;
export type GridKind = (typeof GRID_KINDS)[number];

/** The grid the stage shows: one of its own, or a row grid another plugin gave. */
export type StageGrid = GridKind | StageRowGrid;

/** What is on the stage now. Only booked changes that are due, and Play's reset, change it. */
export type StagePicture = {
  // Undefined shows the "default background" setting.
  background: StageColor | undefined;
  grid: StageGrid;
  // The stage point in the middle of the view, moved by `scroll`.
  middle: StagePoint;
  // Every line, fill and text since the last clear, oldest first.
  drawings: StageDrawing[];
  // The line each owner is growing now, painted over the drawing until the owner's next drawing.
  growing: Map<string, StageDrawing>;
  sprites: Map<string, StageSprite>;
  // Pictures some sprites wear instead of their own, by sprite id.
  costumes: Map<string, StageCostume>;
  // The picture each sprite shows and the run time it first showed, by sprite id, so an animated GIF starts at its first frame.
  pictureStarts: Map<string, { image: string; shownAt: number }>;
  // The pictures each sprite was painted with, by sprite id: the last one that loaded, then those still loading.
  paintedImages: Map<string, string[]>;
  // The newest effect on each sprite, by sprite id. Only Play and taking the sprite off end it.
  effects: Map<string, StageStartedEffect>;
  // Goes up whenever every drawing must be painted again, not just the newest: a clear, a scroll or Play.
  repaintCount: number;
  // Goes up whenever the background or grid behind the drawing changes, which leaves the drawing as it is.
  backdropCount: number;
  listeners: Set<() => void>;
  isChangeQueued: boolean;
};

export function makePicture(): StagePicture {
  return {
    background: undefined,
    grid: 'none',
    middle: { x: 0, y: 0 },
    drawings: [],
    growing: new Map(),
    sprites: new Map(),
    costumes: new Map(),
    pictureStarts: new Map(),
    paintedImages: new Map(),
    effects: new Map(),
    repaintCount: 0,
    backdropCount: 0,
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
  picture.backdropCount += 1;
  changed(picture);
}

function changedBackdrop(picture: StagePicture): void {
  picture.backdropCount += 1;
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
  const owner = drawing.owner;
  if (drawing.kind === 'line' && drawing.isGrowing === true && owner !== undefined) {
    picture.growing.set(owner, drawing);
    changed(picture);
    return;
  }
  if (owner !== undefined) picture.growing.delete(owner);
  if (drawing.kind === 'clear') {
    if (owner === undefined) picture.growing.clear();
    picture.drawings =
      owner === undefined ? [] : picture.drawings.filter((kept) => kept.owner !== owner);
    changedWhole(picture);
    return;
  }
  picture.drawings.push(drawing);
  changed(picture);
}

/** Stop: a line still growing never got its whole line booked, so it goes, and the picture shows only what was drawn. */
export function dropGrowingLines(picture: StagePicture): void {
  if (picture.growing.size === 0) return;
  picture.growing.clear();
  changed(picture);
}

export function setBackground(picture: StagePicture, color: StageColor | undefined): void {
  picture.background = color;
  changedBackdrop(picture);
}

export function setGrid(picture: StagePicture, grid: StageGrid): void {
  picture.grid = grid;
  changedBackdrop(picture);
}

export function setMiddle(picture: StagePicture, middle: StagePoint): void {
  picture.middle = middle;
  changedWhole(picture);
}

// A sprite that moves keeps its start; a new picture, its own or a costume, starts again.
function notePictureStart(picture: StagePicture, id: string, runTime: number): void {
  const image = picture.costumes.get(id)?.image ?? picture.sprites.get(id)?.image;
  if (image === undefined || picture.pictureStarts.get(id)?.image === image) return;
  picture.pictureStarts.set(id, { image, shownAt: runTime });
}

/** Puts a sprite where it was booked at this run time. */
export function placeSprite(
  picture: StagePicture,
  id: string,
  sprite: StageSprite,
  runTime: number,
): void {
  picture.sprites.set(id, sprite);
  notePictureStart(picture, id, runTime);
  changed(picture);
}

/** Moves a shown sprite to a stage point at once, not booked, as when the user drags it. */
export function moveSprite(picture: StagePicture, id: string, at: StagePoint): void {
  const sprite = picture.sprites.get(id);
  if (sprite === undefined) return;
  picture.sprites.set(id, { ...sprite, at });
  changed(picture);
}

export function removeSprite(picture: StagePicture, id: string): void {
  picture.sprites.delete(id);
  picture.pictureStarts.delete(id);
  picture.effects.delete(id);
  changed(picture);
}

/** Starts an effect on a sprite at this run time, in place of the one before. */
export function startEffect(
  picture: StagePicture,
  id: string,
  effect: StageSpriteEffect,
  runTime: number,
): void {
  picture.effects.set(id, { effect, startedAt: runTime });
  changed(picture);
}

/** Dresses a sprite in a costume, or back in its own picture, at this run time. */
export function setCostume(
  picture: StagePicture,
  id: string,
  costume: StageCostume | undefined,
  runTime: number,
): void {
  if (costume === undefined) picture.costumes.delete(id);
  else picture.costumes.set(id, costume);
  notePictureStart(picture, id, runTime);
  changed(picture);
}

/** A sprite by its id, in its costume if it wears one, with the run time its picture first showed and its newest effect. */
export type DressedSprite = {
  id: string;
  sprite: StageSprite;
  shownAt: number;
  effect?: StageStartedEffect;
};

// A shown picture is part of the scene and a turtle is the actor, so the turtle stays on top and is hit first.
const LAYER_ORDER: readonly StageSpriteLayer[] = ['scene', 'actor'];

/** Every sprite as it shows, in the order they are painted: scene, then actors, each oldest first. */
export function dressedSprites(picture: StagePicture): DressedSprite[] {
  const dressed = [...picture.sprites].map(([id, sprite]) => {
    const costume = picture.costumes.get(id);
    const shownAt = picture.pictureStarts.get(id)?.shownAt ?? 0;
    const effect = picture.effects.get(id);
    return {
      id,
      sprite: costume === undefined ? sprite : { ...sprite, ...costume },
      shownAt,
      effect,
    };
  });
  return dressed.toSorted(
    (first, second) =>
      LAYER_ORDER.indexOf(first.sprite.layer) - LAYER_ORDER.indexOf(second.sprite.layer),
  );
}

/** Every picture a sprite has now: its own, the costume it wears, and those it was painted with. */
export function spriteImages(picture: StagePicture): Set<string> {
  const images = new Set<string>();
  for (const sprite of picture.sprites.values()) images.add(sprite.image);
  for (const costume of picture.costumes.values()) images.add(costume.image);
  for (const painted of picture.paintedImages.values())
    for (const image of painted) images.add(image);
  return images;
}

/** Play's fresh start: no sprites, and unless "keep drawing" is on, an empty drawing. */
export function resetPicture(picture: StagePicture, isKeepingDrawing: boolean): void {
  picture.sprites.clear();
  picture.costumes.clear();
  picture.pictureStarts.clear();
  picture.paintedImages.clear();
  picture.effects.clear();
  picture.growing.clear();
  if (!isKeepingDrawing) {
    picture.drawings = [];
    picture.background = undefined;
    picture.middle = { x: 0, y: 0 };
  }
  changedWhole(picture);
}

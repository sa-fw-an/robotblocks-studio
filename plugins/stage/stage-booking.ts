import type { PlainValue, PluginApi } from '@rbs/plugin-api';
import { colorToRgb } from './color-formula';
import { readColor } from './color-reading';
import type {
  StageBookingName,
  StageColor,
  StageGridOffer,
  StagePoint,
  StageRowGrid,
  StageService,
  StageSprite,
  StageViewSwitch,
} from './services';
import {
  addDrawing,
  listenToPicture,
  makePicture,
  placeSprite,
  removeSprite,
  resetPicture,
  setBackground,
  setGrid,
  setMiddle,
  spriteImages,
} from './stage-picture';
import type { GridKind, StagePicture } from './stage-picture';
import { forgetPictures, forgetUnusedDataPictures } from './sprite-images';
import type { PictureCache } from './sprite-images';
import { edgesAround } from './stage-size';

/** The `stage` service as the stage's own blocks see it: the shared part, plus what only they use. */
export type StageBlocksService = StageService & {
  setBackground(at: number, color: StageColor): void;
  showGrid(at: number, grid: GridKind): void;
  scroll(at: number, by: StagePoint): void;
};

/** One started stage: the picture on screen, and what the run already knows. */
export type Stage = {
  picture: StagePicture;
  // True once this run has drawn something and said so.
  hasDrawn: boolean;
  // Moves at once when `scroll` runs, so `edges` is right straight away; the picture follows when due.
  middle: StagePoint;
  // Each sprite as it was last booked, by id, so other plugins can put things beside it.
  sprites: Map<string, StageSprite>;
  // The newest render's own middle and sprites, used only while it runs blocks, so it changes nothing on screen.
  rendered: RunningPart;
  // The sprite pictures the stage piece has loaded, kept until another project opens. A `data:`
  // picture goes as soon as no sprite has it.
  pictures: PictureCache;
  // Grids and switches other plugins offer in the stage window's View menu.
  gridOffers: StageGridOffer[];
  viewSwitches: StageViewSwitch[];
  // The row grid the View menu showed last, so the menu can tick it while it shows.
  menuGrid: { name: string; grid: StageRowGrid } | undefined;
};

/** What running blocks move: the middle and the sprites, of the screen or of a render. */
type RunningPart = { middle: StagePoint; sprites: Map<string, StageSprite> };

/** Books one picture change: recorded as data in a headless render, else `show` runs when due. */
export type Book = (at: number, booking: [StageBookingName, PlainValue], show: () => void) => void;

// A piece's view and the run hooks get only the plugin's `api`, so each stage is found by it.
const stages = new WeakMap<PluginApi, Stage>();

// Asked at each use, never kept, so a render can't change what a live run sees.
function runningPart(api: PluginApi, stage: Stage): RunningPart {
  return api.engine.isRendering() ? stage.rendered : stage;
}

/** The sprites as the running blocks last booked them: a render's own while it runs blocks. */
export function bookedSprites(api: PluginApi, stage: Stage): Map<string, StageSprite> {
  return runningPart(api, stage).sprites;
}

/** A render's own empty middle and sprites, made when it starts. */
export function makeRenderedPart(): RunningPart {
  return { middle: { x: 0, y: 0 }, sprites: new Map() };
}

/** A rehearsal starts: it moves its own copy of the middle and sprites. Gives the function that ends that. */
export function startRehearsedPart(api: PluginApi): () => void {
  const stage = findStage(api);
  const { rendered } = stage;
  const { middle, sprites } = runningPart(api, stage);
  stage.rendered = { middle, sprites: new Map(sprites) };
  return () => {
    stage.rendered = rendered;
  };
}

// Said once a run, as a run draws many times a second.
function tellDrawn(api: PluginApi, stage: Stage): void {
  if (stage.hasDrawn) return;
  stage.hasDrawn = true;
  api.messages.send('stage.drew', null);
}

function makeSharedPart(api: PluginApi, stage: Stage, book: Book): StageService {
  const picture = stage.picture;
  return {
    draw: (at, drawing) => {
      book(at, ['stage.drawing', drawing], () => {
        addDrawing(picture, drawing);
        if (drawing.kind !== 'clear') tellDrawn(api, stage);
      });
    },
    showSprite: (at, id, sprite) => {
      bookedSprites(api, stage).set(id, sprite);
      book(at, ['stage.sprite', { id, sprite }], () => {
        placeSprite(picture, id, sprite, at);
        if (sprite.layer === 'scene') tellDrawn(api, stage);
      });
    },
    hideSprite: (at, id) => {
      bookedSprites(api, stage).delete(id);
      book(at, ['stage.spriteHidden', { id }], () => {
        removeSprite(picture, id);
      });
    },
    edges: () => edgesAround(runningPart(api, stage).middle),
    readColor,
    colorToRgb,
  };
}

// Every picture change is booked at its run time, never drawn now.
/** The one way the stage's services book a change. */
export function makeBook(api: PluginApi): Book {
  return (at, [name, data], show) => {
    if (api.engine.isRendering()) api.engine.record(name, at, data);
    else api.time.bookVisual(at, show);
  };
}

function makeService(api: PluginApi, stage: Stage): StageBlocksService {
  const book = makeBook(api);
  const picture = stage.picture;
  return {
    ...makeSharedPart(api, stage, book),
    setBackground: (at, color) => {
      book(at, ['stage.background', color], () => {
        setBackground(picture, color);
      });
    },
    showGrid: (at, grid) => {
      book(at, ['stage.grid', grid], () => {
        setGrid(picture, grid);
      });
    },
    // A render moves only its own middle, so the screen stays as it was.
    scroll: (at, by) => {
      const part = runningPart(api, stage);
      const middle = { x: part.middle.x + by.x, y: part.middle.y + by.y };
      part.middle = middle;
      book(at, ['stage.scroll', by], () => {
        setMiddle(picture, middle);
      });
    },
  };
}

/** Makes this start's stage and gives the `stage` service. Call it once, in `start`. */
export function startStage(api: PluginApi): void {
  const stage: Stage = {
    picture: makePicture(),
    hasDrawn: false,
    middle: { x: 0, y: 0 },
    sprites: new Map(),
    rendered: makeRenderedPart(),
    pictures: new Map(),
    gridOffers: [],
    viewSwitches: [],
    menuGrid: undefined,
  };
  stages.set(api, stage);
  api.services.provide('stage', makeService(api, stage));
  api.messages.on('program.opened', () => {
    clearStage(stage);
  });
  // Play and hiding a sprite both change the picture, so this lets go of what they took off.
  listenToPicture(stage.picture, () => {
    forgetUnusedDataPictures(stage.pictures, spriteImages(stage.picture));
  });
}

export function findStage(api: PluginApi): Stage {
  const stage = stages.get(api);
  if (stage === undefined) throw new Error('The stage plugin has not started');
  return stage;
}

function forgetLastRun(stage: Stage, isKeepingDrawing: boolean): void {
  if (!isKeepingDrawing) stage.middle = { x: 0, y: 0 };
  stage.sprites.clear();
  stage.hasDrawn = false;
}

// The run is about to start, so this is not a run-time change and is not booked.
/** Play: puts the stage back, keeping the drawing if `isKeepingDrawing`. */
export function resetStage(stage: Stage, isKeepingDrawing: boolean): void {
  forgetLastRun(stage, isKeepingDrawing);
  resetPicture(stage.picture, isKeepingDrawing);
}

/** A loop begins again: the picture is put back only once the end of the last pass has been seen. */
export function restartStage(api: PluginApi, isKeepingDrawing: boolean): void {
  const stage = findStage(api);
  forgetLastRun(stage, isKeepingDrawing);
  api.time.bookVisual(0, () => {
    resetPicture(stage.picture, isKeepingDrawing);
  });
}

// The grid, a kept drawing and the loaded pictures belong to the project that made them, so another project starts without them.
/** Opening a project: a stage as fresh as a new project's. */
function clearStage(stage: Stage): void {
  resetStage(stage, false);
  setGrid(stage.picture, 'none');
  forgetPictures(stage.pictures);
}

/** The stage window's Clear: stops a run, then erases the drawing, takes every sprite off, hides the grid and says so. */
export function clearFromButton(api: PluginApi): void {
  if (api.engine.status() !== 'stopped') api.tools.stop();
  clearStage(findStage(api));
  api.messages.send('stage.cleared', null);
}

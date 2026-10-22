import type { PluginApi } from '@rbs/plugin-api';
import { readColor } from './color-reading';
import type { StageColor, StagePoint, StageService } from './services';
import {
  addDrawing,
  makePicture,
  placeSprite,
  removeSprite,
  resetPicture,
  setBackground,
  setGrid,
  setMiddle,
} from './stage-picture';
import type { GridKind, StagePicture } from './stage-picture';
import { edgesAround } from './stage-size';

/** The `stage` service as the stage's own blocks see it: the shared part, plus what only they use. */
export type StageBlocksService = StageService & {
  setBackground(at: number, color: StageColor): void;
  showGrid(at: number, grid: GridKind): void;
  scroll(at: number, by: StagePoint): void;
};

/** One started stage: the picture on screen, and what the run already knows (07 §5). */
export type Stage = {
  picture: StagePicture;
  // Moves at once when `scroll` runs, so `edges` is right straight away; the picture follows when due.
  middle: StagePoint;
  // Only while a headless run is going: its own middle, so it changes nothing on screen (06 §16).
  headless: { middle: StagePoint } | null;
};

type Book = (at: number, show: () => void) => void;

// A piece's view and the run hooks get only the plugin's `api`, so each stage is found by it (09 §3.1).
const stages = new WeakMap<PluginApi, Stage>();

function makeSharedPart(stage: Stage, book: Book): StageService {
  const picture = stage.picture;
  return {
    draw: (at, drawing) => {
      book(at, () => {
        addDrawing(picture, drawing);
      });
    },
    showSprite: (at, id, sprite) => {
      book(at, () => {
        placeSprite(picture, id, sprite);
      });
    },
    hideSprite: (at, id) => {
      book(at, () => {
        removeSprite(picture, id);
      });
    },
    edges: () => edgesAround(stage.headless?.middle ?? stage.middle),
    readColor,
  };
}

function makeService(api: PluginApi, stage: Stage): StageBlocksService {
  // Every picture change is booked at its run time, never drawn now (07 §5).
  const book: Book = (at, show) => {
    if (stage.headless === null) api.time.bookVisual(at, show);
  };
  const picture = stage.picture;
  return {
    ...makeSharedPart(stage, book),
    setBackground: (at, color) => {
      book(at, () => {
        setBackground(picture, color);
      });
    },
    showGrid: (at, grid) => {
      book(at, () => {
        setGrid(picture, grid);
      });
    },
    scroll: (at, by) => {
      const headless = stage.headless;
      if (headless !== null) {
        headless.middle = { x: headless.middle.x + by.x, y: headless.middle.y + by.y };
        return;
      }
      const middle = { x: stage.middle.x + by.x, y: stage.middle.y + by.y };
      stage.middle = middle;
      book(at, () => {
        setMiddle(picture, middle);
      });
    },
  };
}

/** Makes this start's stage and gives the `stage` service (03 §4.3). Call it once, in `start`. */
export function startStage(api: PluginApi): void {
  const stage: Stage = { picture: makePicture(), middle: { x: 0, y: 0 }, headless: null };
  stages.set(api, stage);
  api.services.provide('stage', makeService(api, stage));
}

export function findStage(api: PluginApi): Stage {
  const stage = stages.get(api);
  if (stage === undefined) throw new Error('The stage plugin has not started');
  return stage;
}

// The run is about to start, so this is not a run-time change and is not booked (06 §3).
/** Play: puts the stage back, keeping the drawing if `isKeepingDrawing`. */
export function resetStage(stage: Stage, isKeepingDrawing: boolean): void {
  if (!isKeepingDrawing) stage.middle = { x: 0, y: 0 };
  resetPicture(stage.picture, isKeepingDrawing);
}

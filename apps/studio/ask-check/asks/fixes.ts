import type { AskGroup } from '../ask-types';
import { hasPartsTogether, lastsBars, playsNotes, playsTune } from '../checks/music-checks';
import { drawsPolygons, drawsShapes } from '../checks/picture-checks';
import {
  CROOKED_SQUARE,
  DIVIDES_BY_ZERO,
  NO_START,
  ONE_PASS,
  PARTS_IN_A_ROW,
  PEN_IS_UP,
  SILENT_TUNE,
  TUNE_STEPS,
  WRONG_ACTION_NAME,
} from './open-projects';

const playsTheTune = playsTune('the tune', TUNE_STEPS);

/** Projects with a mistake in them: the mistake must go, and what the project is meant to do must happen. */
export const FIXES: AskGroup = {
  name: 'fixes',
  asks: [
    {
      words: 'it says error when i press play, fix',
      open: WRONG_ACTION_NAME,
      checks: [playsTheTune],
    },
    { words: 'nothing happens when I press play??', open: NO_START, checks: [playsTheTune] },
    {
      words: 'my square looks weird, can you fix it',
      open: CROOKED_SQUARE,
      checks: [drawsPolygons(4)],
    },
    { words: 'i cant hear anything', open: SILENT_TUNE, checks: [playsTheTune] },
    { words: 'arreglalo por favor', open: DIVIDES_BY_ZERO, checks: [playsTheTune, drawsShapes(1)] },
    {
      words: 'the piano and the cello should play at the same time but the cello waits. fix it',
      open: PARTS_IN_A_ROW,
      checks: [
        hasPartsTogether,
        playsNotes(11),
        playsTune('the piano part', [0, -2, -4, -2, 0, 0, 0]),
      ],
    },
    { words: 'لماذا لا يظهر الرسم؟ أصلحه', open: PEN_IS_UP, checks: [drawsPolygons(6)] },
    {
      words: 'it should play 4 times but plays once',
      open: ONE_PASS,
      checks: [playsNotes(12), lastsBars(3)],
    },
  ],
};

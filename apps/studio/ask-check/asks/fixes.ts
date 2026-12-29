import type { AskGroup } from '../ask-types';
import { fixesFailure } from '../checks/block-checks';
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
      open: { code: WRONG_ACTION_NAME },
      checks: [fixesFailure, playsTheTune],
    },
    {
      words: 'nothing happens when I press play??',
      open: { code: NO_START },
      checks: [playsTheTune],
    },
    {
      words: 'my square looks weird, can you fix it',
      open: { code: CROOKED_SQUARE },
      checks: [drawsPolygons(4)],
    },
    { words: 'i cant hear anything', open: { code: SILENT_TUNE }, checks: [playsTheTune] },
    {
      words: 'arreglalo por favor',
      open: { code: DIVIDES_BY_ZERO },
      checks: [fixesFailure, playsTheTune, drawsShapes(1)],
    },
    {
      words: 'the piano and the cello should play at the same time but the cello waits. fix it',
      open: { code: PARTS_IN_A_ROW },
      checks: [
        hasPartsTogether,
        playsNotes(11),
        playsTune('the piano part', [0, -2, -4, -2, 0, 0, 0]),
      ],
    },
    { words: 'لماذا لا يظهر الرسم؟ أصلحه', open: { code: PEN_IS_UP }, checks: [drawsPolygons(6)] },
    {
      words: 'it should play 4 times but plays once',
      open: { code: ONE_PASS },
      checks: [playsNotes(12), lastsBars(3)],
    },
  ],
};

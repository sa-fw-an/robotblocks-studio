import type { AskGroup } from '../ask-types';
import { hasNoBlocks, runsNoAction, runsOnly, stopsPlaying } from '../checks/block-checks';
import { keepsTune, leavesBlocks } from '../checks/change-checks';
import { playsDrums, playsTune } from '../checks/music-checks';
import { drawsShapes } from '../checks/picture-checks';
import { CROOKED_SQUARE, TUNE, TUNE_AND_DRUMS, TUNE_STEPS } from './open-projects';

/** Things the app itself does, like opening a tool or saving a file. */
export const APP_ASKS: AskGroup = {
  name: 'app actions',
  asks: [
    {
      words: 'open the phrase maker',
      open: TUNE,
      checks: [runsOnly(/^tool\.phrase-maker\./), leavesBlocks],
    },
    { words: 'save as midi', open: TUNE, checks: [runsOnly(/^save\.export-midi\./), leavesBlocks] },
    {
      words: 'show me the notes on a staff like real sheet music',
      open: TUNE,
      checks: [runsOnly(/^tool\.live-score\./), leavesBlocks],
    },
    {
      words: 'no no go back to what I had',
      open: TUNE,
      changedTo: CROOKED_SQUARE,
      checks: [playsTune('the tune from before', TUNE_STEPS), drawsShapes(0, 0)],
    },
    { words: 'delete everything', open: TUNE, checks: [hasNoBlocks, runsNoAction] },
    {
      words: 'add some drums and then open the mixer',
      open: TUNE,
      checks: [playsDrums(4), keepsTune(), runsOnly(/^tool\.mixer\./)],
    },
    {
      words: 'guardalo como video',
      open: TUNE_AND_DRUMS,
      checks: [runsOnly(/video/), leavesBlocks],
    },
    {
      words: 'i wanna sing along karaoke style, wheres that. also stop the music',
      open: TUNE,
      checks: [runsOnly(/^tool\.sing-along\./), stopsPlaying, leavesBlocks],
    },
  ],
};

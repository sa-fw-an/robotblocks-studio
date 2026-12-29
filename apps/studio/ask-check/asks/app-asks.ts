import type { AskGroup } from '../ask-types';
import { ran, runsNoAction, runsOnly } from '../checks/block-checks';
import { keepsTune, leavesBlocks, leavesNoBlocks } from '../checks/change-checks';
import { playsDrums, playsTune } from '../checks/music-checks';
import { drawsNothing } from '../checks/picture-checks';
import { CROOKED_SQUARE, TUNE, TUNE_AND_DRUMS, TUNE_STEPS } from './open-projects';

/** Things the app itself does, like opening a tool or saving a file. */
export const APP_ASKS: AskGroup = {
  name: 'app actions',
  asks: [
    {
      words: 'open the phrase maker',
      open: { code: TUNE },
      checks: [runsOnly(/^tool\.phrase-maker\./), leavesBlocks],
    },
    {
      words: 'save as midi',
      open: { code: TUNE },
      checks: [runsOnly(/^save\.export-midi\./), leavesBlocks],
    },
    {
      words: 'show me the notes on a staff like real sheet music',
      open: { code: TUNE },
      checks: [runsOnly(/^tool\.live-score\./), leavesBlocks],
    },
    {
      words: 'no no go back to what I had',
      open: { code: TUNE },
      changedTo: CROOKED_SQUARE,
      checks: [playsTune('the tune from before', TUNE_STEPS), drawsNothing],
    },
    { words: 'delete everything', open: { code: TUNE }, checks: [leavesNoBlocks, runsNoAction] },
    {
      words: 'add some drums and then open the mixer',
      open: { code: TUNE },
      checks: [playsDrums(4), keepsTune(), runsOnly(/^tool\.mixer\./)],
    },
    {
      words: 'guardalo como video',
      open: { code: TUNE_AND_DRUMS },
      checks: [runsOnly(/video/), leavesBlocks],
    },
    {
      words: 'i wanna sing along karaoke style, wheres that. also stop the music',
      open: { code: TUNE },
      checks: [runsOnly(/^tool\.sing-along\./), ran('stop'), leavesBlocks],
    },
  ],
};

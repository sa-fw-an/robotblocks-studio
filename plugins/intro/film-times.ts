import { CLASSIC_BLOCKS, SOFT_BLOCKS } from './colors';
import type { BlockPair } from './colors';

/** One block of the story's program: its colour, its words (a text key), when it snaps in, and its sound. */
export type StoryBlock = {
  colors: BlockPair;
  label: string;
  snapAt: number;
  hz: number;
  isDrum: boolean;
};

// Times are in seconds from the start of the film.

/** The program that wakes the world: Start, three notes and a drum, then pen down. */
export const STORY_BLOCKS: readonly StoryBlock[] = [
  {
    colors: SOFT_BLOCKS['logic.action'],
    label: 'blocks.start',
    snapAt: 4.3,
    hz: 261.63,
    isDrum: false,
  },
  {
    colors: SOFT_BLOCKS['music.pitch'],
    label: 'blocks.noteC',
    snapAt: 5.6,
    hz: 523.25,
    isDrum: false,
  },
  {
    colors: SOFT_BLOCKS['music.pitch'],
    label: 'blocks.noteE',
    snapAt: 6.3,
    hz: 659.25,
    isDrum: false,
  },
  { colors: SOFT_BLOCKS['drums.drum'], label: 'blocks.drum', snapAt: 7.0, hz: 110, isDrum: true },
  {
    colors: SOFT_BLOCKS['music.pitch'],
    label: 'blocks.noteG',
    snapAt: 7.7,
    hz: 783.99,
    isDrum: false,
  },
  {
    colors: SOFT_BLOCKS['turtle.pen'],
    label: 'blocks.penDown',
    snapAt: 8.4,
    hz: 1046.5,
    isDrum: false,
  },
];

/** The turtle wakes, then walks and draws for DRAW_SECONDS. */
export const WAKE_AT = 10.2;
export const DRAW_AT = 11;
export const DRAW_SECONDS = 5;

/** The trail changes colour along the way, through these families, with one note for each colour. */
export const TRAIL_COLORS: readonly BlockPair[] = [
  SOFT_BLOCKS['turtle.pen'],
  SOFT_BLOCKS['logic.flow'],
  SOFT_BLOCKS['logic.action'],
  SOFT_BLOCKS['music.pitch'],
  SOFT_BLOCKS['music.tone'],
  SOFT_BLOCKS['turtle.graphics'],
  SOFT_BLOCKS['logic.boolean'],
  SOFT_BLOCKS['logic.number'],
];
export const TRAIL_NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];

/** The title: the app icon snaps together, then the letters drop in one by one. */
export const ICON_AT = 17.2;
export const ICON_WHITE_AT = ICON_AT + 0.3;
export const ICON_YELLOW_AT = ICON_AT + 0.6;
export const LETTERS_AT = ICON_AT + 0.85;
export const LETTER_GAP = 0.08;
export const LETTER_FALL_SECONDS = 0.32;

/** The title's letters take turns through the block colours, Classic so they read from far away. */
export const LETTER_COLORS: readonly BlockPair[] = [
  CLASSIC_BLOCKS['logic.flow'],
  CLASSIC_BLOCKS['logic.action'],
  CLASSIC_BLOCKS['logic.boxes'],
  CLASSIC_BLOCKS['logic.number'],
  CLASSIC_BLOCKS['logic.boolean'],
  CLASSIC_BLOCKS['music.rhythm'],
  CLASSIC_BLOCKS['music.pitch'],
  CLASSIC_BLOCKS['music.tone'],
  CLASSIC_BLOCKS['drums.drum'],
  CLASSIC_BLOCKS['turtle.pen'],
];

/** When the last of `letterCount` letters has landed. */
export function titleDoneAt(letterCount: number): number {
  return LETTERS_AT + (letterCount - 1) * LETTER_GAP + LETTER_FALL_SECONDS;
}

/** The frame the still intro shows, with reduced motion: the drawing done, the morning come. */
export const STILL_AT = 19.8;

/** How long the film plays before the chapter break, in milliseconds. */
export const FILM_MS = 21000;

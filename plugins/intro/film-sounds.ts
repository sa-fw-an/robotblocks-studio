import {
  DRAW_AT,
  DRAW_SECONDS,
  ICON_WHITE_AT,
  ICON_YELLOW_AT,
  LETTER_FALL_SECONDS,
  LETTER_GAP,
  LETTERS_AT,
  STORY_BLOCKS,
  TRAIL_NOTES,
  titleDoneAt,
} from './film-times';

/** One sound of the film: when, in milliseconds from its start, how high, and whether it is a soft drum thump. */
export type FilmSound = { at: number; hz: number; isDrum: boolean };

// A rising run for the title's letters, one note a letter, an octave up once it runs out.
const LETTER_NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];
// A soft C major chord once the title has landed.
const LAST_CHORD = [261.63, 329.63, 392];
const LAST_CHORD_AFTER_TITLE = 0.15;

const sound = (seconds: number, hz: number, isDrum = false): FilmSound => ({
  at: seconds * 1000,
  hz,
  isDrum,
});

function letterSounds(letterCount: number): FilmSound[] {
  return Array.from({ length: letterCount }, (_unused, i) => {
    const note = LETTER_NOTES[i % LETTER_NOTES.length] ?? 0;
    const octave = i >= LETTER_NOTES.length ? 2 : 1;
    return sound(LETTERS_AT + i * LETTER_GAP + LETTER_FALL_SECONDS, note * octave);
  });
}

/** Every sound in the film, for a title of `letterCount` letters: each block as it snaps, the trail's notes,
    the icon's two snaps, the letters, and the last chord. */
export function listFilmSounds(letterCount: number): FilmSound[] {
  const trailStep = DRAW_SECONDS / TRAIL_NOTES.length;
  return [
    ...STORY_BLOCKS.map((block) => sound(block.snapAt, block.hz, block.isDrum)),
    ...TRAIL_NOTES.map((hz, i) => sound(DRAW_AT + i * trailStep, hz)),
    sound(ICON_WHITE_AT, 392),
    sound(ICON_YELLOW_AT, 523.25),
    ...letterSounds(letterCount),
    ...LAST_CHORD.map((hz) => sound(titleDoneAt(letterCount) + LAST_CHORD_AFTER_TITLE, hz)),
  ];
}

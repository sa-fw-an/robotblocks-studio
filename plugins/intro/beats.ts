import { FILM_MS, titleDoneAt } from './film-times';

/** Something the words over the film do at a moment: show a caption, hide it, show the line under the title, end. */
export type BeatAct =
  | { kind: 'caption'; caption: string }
  | { kind: 'hideCaption' }
  | { kind: 'tagline' }
  | { kind: 'end' };

/** One beat of the film's words, `at` milliseconds from the film's start. */
export type Beat = { at: number; act: BeatAct };

// Each caption as [shows at, hides at, text key], in milliseconds.
const CAPTIONS: readonly [number, number, string][] = [
  [700, 3500, 'captions.quiet'],
  [3900, 6500, 'captions.firstBlock'],
  [6800, 9600, 'captions.townWakes'],
  [10000, 13800, 'captions.turtleDraws'],
  [16200, 18600, 'captions.yourTurn'],
];
// The line under the title comes just after the last letter lands.
const TAGLINE_AFTER_TITLE_MS = 200;

/** Every beat of the film's words, in time order, for a title of `letterCount` letters. */
export function listBeats(letterCount: number): Beat[] {
  const captions = CAPTIONS.flatMap(([showAt, hideAt, caption]): Beat[] => [
    { at: showAt, act: { kind: 'caption', caption } },
    { at: hideAt, act: { kind: 'hideCaption' } },
  ]);
  const taglineAt = titleDoneAt(letterCount) * 1000 + TAGLINE_AFTER_TITLE_MS;
  const beats: Beat[] = [
    ...captions,
    { at: taglineAt, act: { kind: 'tagline' } },
    { at: FILM_MS, act: { kind: 'end' } },
  ];
  return beats.toSorted((first, second) => first.at - second.at);
}

/** Acts on each beat at its time, counted from now. Gives back a function that cancels the beats still to come. */
export function playBeats(beats: readonly Beat[], act: (beat: BeatAct) => void): () => void {
  const timers = beats.map((beat) =>
    window.setTimeout(() => {
      act(beat.act);
    }, beat.at),
  );
  return () => {
    timers.forEach((timer) => {
      window.clearTimeout(timer);
    });
  };
}

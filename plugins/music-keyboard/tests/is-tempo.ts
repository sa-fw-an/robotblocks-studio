/** Music's `isTempo`, as the `music.tempo` stand-in gives it: 30 to 1000 quarter notes a minute. */
export const isTempo = (bpm: number) => bpm >= 30 && bpm <= 1000;

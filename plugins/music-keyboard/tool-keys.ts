import { keyWords } from './key-layout';

/** A key of the Music Keyboard: a piano key by semitones above C0, a frequency in hertz, or a drum by its id like `snare` (v3's three kinds of key). */
export type ToolKey =
  | { kind: 'pitch'; semitone: number }
  | { kind: 'hertz'; hertz: number }
  | { kind: 'drum'; drum: string };

/** A name no other key has, for telling held keys apart. */
export function keyId(key: ToolKey): string {
  if (key.kind === 'pitch') return `pitch ${String(key.semitone)}`;
  if (key.kind === 'hertz') return `hertz ${String(key.hertz)}`;
  return `drum ${key.drum}`;
}

/** The piano key this many semitones above C0. */
export function pitchKey(semitone: number): ToolKey {
  return { kind: 'pitch', semitone };
}

/** The words for a key: `sol♯ 4`, the hertz words with the number put in (like `440 Hz`), or the drum's id, as v3 shows it. */
export function keyText(key: ToolKey, hertzWords: string): string {
  if (key.kind === 'pitch') return keyWords(key.semitone);
  if (key.kind === 'hertz') return hertzWords.replace('{hertz}', String(key.hertz));
  return key.drum;
}

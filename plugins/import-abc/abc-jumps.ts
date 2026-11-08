import type { JumpMark } from '../import-song/services';
import type { AbcVoice } from './abc-voice';

// The ABC decorations (ABC 2.1 section 4.14, and 2.2's al Fine and al Coda) that make play jump. `!dacoda!`
// is the words "Da Coda", which sheet music writes where play goes on to the coda.
export const JUMP_DECORATIONS = new Map<string, JumpMark>([
  ['segno', 'segno'],
  ['coda', 'coda'],
  ['dacoda', 'toCoda'],
  ['fine', 'fine'],
  ['D.C.', 'daCapo'],
  ['dacapo', 'daCapo'],
  ['D.C.alfine', 'daCapo'],
  ['D.C.alcoda', 'daCapo'],
  ['D.S.', 'dalSegno'],
  ['D.S.alfine', 'dalSegno'],
  ['D.S.alcoda', 'dalSegno'],
]);

/** A jump mark in the bar being written. A segno or coda marks the bar's start; others its end. */
export function playJump(voice: AbcVoice, jump: JumpMark): void {
  const { jumps } = voice.bar.repeat;
  if (!jumps.includes(jump)) jumps.push(jump);
}

/** Gives every voice the jump marks of every voice, bar by bar, since a tune often writes its D.C.
 * in one voice, and all its voices must jump together. */
export function shareJumps(voices: readonly AbcVoice[]): void {
  const byBar: Set<JumpMark>[] = [];
  for (const voice of voices) {
    voice.bars.forEach((bar, index) => {
      const marks = byBar[index] ?? new Set<JumpMark>();
      for (const jump of bar.repeat.jumps) marks.add(jump);
      byBar[index] = marks;
    });
  }
  for (const voice of voices) {
    voice.bars.forEach((bar, index) => {
      bar.repeat.jumps = [...(byBar[index] ?? [])];
    });
  }
}

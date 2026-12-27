import type { PlannedNote } from './memory';
import { FULL_MIX_VOLUME } from './mix-volumes';
import type { Player } from './player';
import type { HeardNote } from './services';
import { threadMixVolume } from './stack-sound';

// A pitch held on from the note before starts nothing new, so its volume doesn't count.
function loudestVolume(note: PlannedNote, hertz: readonly number[]): number {
  const drumVolumes = note.drums.map(({ drum }) => note.drumVolumes[drum] ?? note.volume);
  return Math.max(0, ...drumVolumes, ...(hertz.length > 0 ? [note.volume] : []));
}

/** What the note hearers are told of a note a thread plays now. */
export function heardNote(player: Player, note: PlannedNote): HeardNote {
  const hertz = note.pitches.map(({ hz }) => hz).filter((hz) => !note.heldPitches.includes(hz));
  // 0 in a silent stack.
  const mixVolume = threadMixVolume(player.ctx) ?? FULL_MIX_VOLUME;
  return {
    start: note.start,
    length: note.soundLength,
    hertz,
    drums: note.drums.map(({ drum }) => drum),
    volume: (loudestVolume(note, hertz) * mixVolume) / FULL_MIX_VOLUME,
  };
}

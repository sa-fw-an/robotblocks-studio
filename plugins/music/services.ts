import type { BlockCtx, MayPause } from '@rbs/plugin-api';

/** The `music` service: what other plugins' blocks ask of the note their thread is building (11 §5.5). */
export type MusicService = {
  /** Adds a drum or sound effect, by instrument name, to the note this thread is building. Outside a note it plays as a 1/4 note and waits for it (11 §5.6). */
  playDrum(ctx: BlockCtx, drum: string): MayPause<void>;
  /** From now on this thread plays each pitch as this drum, or as pitches again when undefined. Gives back the drum it replaced (`set-drum`, 11 §5.6). */
  setDrumForPitches(ctx: BlockCtx, drum: string | undefined): string | undefined;
  /** From now on this thread plays this drum, by instrument name, at this volume (0 to 100) instead of the note's volume (`set-drum-volume`, 11 §5.6). */
  setDrumVolume(ctx: BlockCtx, drum: string, volume: number): void;
};

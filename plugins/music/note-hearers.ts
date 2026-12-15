import type { BlockCtx } from '@rbs/plugin-api';
import musicMemory from './memory';
import type { MusicNotesService, NoteHearer, NoteTimesHearer } from './services';

/** The `music.notes` service, with the parts only music uses: telling every listener a note played, and its times. */
export type NoteHearers = MusicNotesService & {
  tell(ctx: BlockCtx, start: number): void;
  tellTimes(ctx: BlockCtx, start: number, end: number): void;
};

// Inside a tie or tuplet the notes are only collected and wait for their mouth to end, so they don't count.
// `define-mode` and `map-pitch-to-drum` build a note they never play, so neither do they.
function isBuilding(ctx: BlockCtx): boolean {
  const thread = ctx.memory(musicMemory);
  const isNeverPlayed = thread.definingMode !== null || thread.mappingDrum !== null;
  return thread.building !== null && thread.tied === null && !isNeverPlayed;
}

/** Makes the `music.notes` service. Call it once, in `start`. */
export function makeNoteHearers(): NoteHearers {
  const hearers = new Set<NoteHearer>();
  const timesHearers = new Set<NoteTimesHearer>();
  return {
    listen(hear) {
      hearers.add(hear);
      return () => {
        hearers.delete(hear);
      };
    },
    isBuilding,
    listenToTimes(hear) {
      timesHearers.add(hear);
      return () => {
        timesHearers.delete(hear);
      };
    },
    tell(ctx, start) {
      for (const hear of hearers) hear(ctx, start);
    },
    tellTimes(ctx, start, end) {
      for (const hear of timesHearers) hear(ctx, start, end);
    },
  };
}

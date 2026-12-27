import type { BlockCtx } from '@rbs/plugin-api';
import musicMemory from './memory';
import type { NoteMoves } from './memory';
import type {
  HeardNote,
  MoveTiming,
  MusicNotesService,
  NoteHearer,
  NoteTimesHearer,
} from './services';

/** The `music.notes` service, with the parts only music uses: telling every listener a note played, and its times. */
export type NoteHearers = MusicNotesService & {
  tell(ctx: BlockCtx, note: HeardNote): void;
  tellBuilt(ctx: BlockCtx, note: number): void;
  tellTimes(ctx: BlockCtx, moves: NoteMoves): void;
};

// `define-mode` and `map-pitch-to-drum` build a note they never play, and `note-count` only counts
// its notes, so nothing would ever tell the times of a move kept inside them.
function moveTiming(ctx: BlockCtx): MoveTiming {
  const thread = ctx.memory(musicMemory);
  if (thread.definingMode !== null || thread.mappingDrum !== null) return 'at-once';
  if (thread.isCounting) return 'at-once';
  if (thread.building !== null) return 'in-note';
  return thread.tied === null ? 'at-once' : 'between-notes';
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
    moveTiming,
    listenToTimes(hearer) {
      timesHearers.add(hearer);
      return () => {
        timesHearers.delete(hearer);
      };
    },
    tell(ctx, note) {
      for (const hear of hearers) hear(ctx, note);
    },
    tellBuilt(ctx, note) {
      for (const hearer of timesHearers) hearer.noteBuilt(ctx, note);
    },
    tellTimes(ctx, { note, start, end }) {
      for (const hearer of timesHearers) hearer.noteTimed(ctx, note, start, end);
    },
  };
}

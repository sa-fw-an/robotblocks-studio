import type { BlockCtx } from '@rbs/plugin-api';
import type { MusicNotesService, NoteHearer } from './services';

/** The `music.notes` service, with the part only music uses: telling every listener a note played. */
export type NoteHearers = MusicNotesService & { tell(ctx: BlockCtx, start: number): void };

/** Makes the `music.notes` service. Call it once, in `start`. */
export function makeNoteHearers(): NoteHearers {
  const hearers = new Set<NoteHearer>();
  return {
    listen(hear) {
      hearers.add(hear);
      return () => {
        hearers.delete(hear);
      };
    },
    tell(ctx, start) {
      for (const hear of hearers) hear(ctx, start);
    },
  };
}

import type { BlockCtx, BlockId } from '@rbs/plugin-api';
import { TEMPO_SLOTS } from './block-slots';
import memory from './memory';
import type { MusicThreadMemory, TempoSource } from './memory';
import { readNoteValue } from './note-value';
import { quarterNotesPerMinute } from './thread-state';

// The tempo typed in a tempo block now, or null when the block is gone or a Value block works a slot out.
function typedTempo(ctx: BlockCtx, id: BlockId): number | null {
  const block = ctx.program.read().blocks[id];
  if (block === undefined) return null;
  const { bpm, 'beat-value': typedValue } = {
    bpm: TEMPO_SLOTS.bpm.default,
    'beat-value': TEMPO_SLOTS['beat-value'].default,
    ...block.slots,
  };
  if (typeof bpm !== 'number') return null;
  if (typeof typedValue !== 'string' && typeof typedValue !== 'number') return null;
  const beatValue = readNoteValue(typedValue);
  return beatValue && beatValue.top > 0 ? quarterNotesPerMinute(bpm, beatValue) : null;
}

/** The block running now, as the source of a tempo: `followTempoEdits` hears when its typed tempo changes. */
export function tempoSourceOf(ctx: BlockCtx): TempoSource {
  return { block: ctx.block, typed: typedTempo(ctx, ctx.block) };
}

// The source with the tempo typed in its block now, when that changed since the block ran.
function editedSource(ctx: BlockCtx, source: TempoSource | null) {
  if (source === null) return undefined;
  const typed = typedTempo(ctx, source.block);
  return typed === null || typed === source.typed ? undefined : { block: source.block, typed };
}

/** Takes the new tempo of a tempo block changed while the program plays, in the editor or by the Tempo tool, from the note at `runTime` on. */
export function followTempoEdits(ctx: BlockCtx, thread: MusicThreadMemory, runTime: number): void {
  const { masterTempo } = ctx.sharedMemory(memory);
  const isMaster = thread.tempo === null;
  const edited = editedSource(
    ctx,
    isMaster ? (masterTempo.at(-1)?.source ?? null) : thread.tempoSource,
  );
  if (edited === undefined) return;
  const bpm = edited.typed;
  if (isMaster) {
    masterTempo.push({ at: runTime, bpm, source: edited });
  } else {
    thread.tempo = bpm;
    thread.tempoSource = edited;
  }
  ctx.send('music.tempoChanged', { thread: ctx.thread.id, bpm, isMaster });
}

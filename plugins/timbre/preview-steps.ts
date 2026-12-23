import { makeIdMaker } from '@rbs/plugin-api';
import type { BlockId, PluginApi, Project } from '@rbs/plugin-api';
import type { NoteBooking, PreviewStep, SoundBookings } from '../sound/services';
import { listCallableStacks } from './plugged-values';

/** The timbre block a preview plays, and its instrument's full name, like `timbre.bell`. */
export type PreviewedTimbre = { top: BlockId; instrument: string };

const PREVIEW_CHANNEL = 'preview';
// Sol, long enough to hear the whole envelope.
const SOL = { channel: PREVIEW_CHANNEL, hz: 392, length: 1, volume: 80 };
// Notes in a `forever` are cut here.
const LONGEST_SECONDS = 60;

/** One sol on this instrument. */
export function solOn(instrument: string): Omit<NoteBooking, 'at'> {
  return { ...SOL, instrument };
}

// The project with only the timbre's notes to play, in a Start of their own. The program's own Starts are
// left out, since a soloed one would keep the notes silent.
function projectOfNotes(api: PluginApi, project: Project, firstInside: BlockId): Project {
  const start = makeIdMaker(project, 'preview')();
  const others = Object.entries(project.blocks).filter(([, { name }]) => name !== 'logic.start');
  return {
    ...project,
    blocks: {
      ...Object.fromEntries(others),
      [start]: { name: 'logic.start', inside: { do: firstInside } },
    },
    stacks: [...listCallableStacks(api, project), { top: start, x: 0, y: 0 }],
  };
}

// Finds the notes in a silent run, so blocks like a repeat or a chord count as they do in a program.
async function findNotes(api: PluginApi, top: BlockId): Promise<NoteBooking[]> {
  const project = api.program.read();
  const firstInside = project.blocks[top]?.inside?.do;
  if (firstInside === undefined) return [];
  const { bookings } = await api.engine.renderHeadless(projectOfNotes(api, project, firstInside), {
    maxTime: LONGEST_SECONDS,
  });
  return bookings
    .filter((booking) => booking.name === 'sound.note')
    .map((booking) => booking.data as SoundBookings['sound.note']); // The sound plugin records exactly this under that name.
}

// One step for each moment a note starts, lasting until the next one starts.
function stepsOf(notes: readonly NoteBooking[], instrument: string): PreviewStep[] {
  const starts = [...new Set(notes.map((note) => note.at))].toSorted((left, right) => left - right);
  return starts.map((start, index) => {
    const together = notes
      .filter((note) => note.at === start)
      .map((note) => ({ ...note, channel: PREVIEW_CHANNEL, instrument }));
    const longest = Math.max(...together.map((note) => note.length));
    const end = starts[index + 1] ?? start + longest;
    return { seconds: end - start, notes: together, hits: [] };
  });
}

/** The notes inside a timbre block, all on its own instrument, for the sound service's preview. One sol when there are none. */
export async function listPreviewSteps(
  api: PluginApi,
  { top, instrument }: PreviewedTimbre,
): Promise<PreviewStep[]> {
  const steps = stepsOf(await findNotes(api, top), instrument);
  if (steps.length > 0) return steps;
  return [{ seconds: SOL.length, notes: [solOn(instrument)], hits: [] }];
}

import type { BlockId, PluginApi } from '@rbs/plugin-api';
import type { ScoreDrum, ScoreService } from '../score/services';
import { drumName } from './note-labels';
import { markChanged } from './score-keeper';
import type { ScoreKeeper } from './score-keeper';
import { cantEditWords, changedWords, readSlot, slotsStep } from './slot-edits';
import { letterStep } from './written-notes';

// A drum slot saves the kit sound's short name: `snare` plays `drums.snare`.
const DRUM_PREFIX = 'drums.';

// The step a drum sits on, counted in letters from C0, as a pitch staff counts them.
function drumStep(place: ScoreDrum): number {
  return letterStep(place.step, place.octave);
}

function drumsOf(keeper: ScoreKeeper) {
  return keeper.score.threads.flatMap((thread) => thread.notes.flatMap((note) => note.drums));
}

/** The drum a drag or key lands on: the score's drums are the only lines with a drum, so it takes the one on that side of `fromStep` nearest to `fromStep + steps`. */
export function chooseDrum(
  instruments: readonly string[],
  placeDrum: ScoreService['placeDrum'],
  fromStep: number,
  steps: number,
): string | undefined {
  const target = fromStep + steps;
  const onThatSide = instruments.filter((instrument) => {
    const step = drumStep(placeDrum(instrument));
    return steps > 0 ? step > fromStep : step < fromStep;
  });
  const distance = (instrument: string) => Math.abs(drumStep(placeDrum(instrument)) - target);
  return onThatSide.reduce<string | undefined>(
    (nearest, instrument) =>
      nearest === undefined || distance(instrument) < distance(nearest) ? instrument : nearest,
    undefined,
  );
}

/** Moves a `play-drum` block to another drum line of the score, in one edit step, and its heads with it. Gives the words to show. */
export function editDrum(
  api: PluginApi,
  keeper: ScoreKeeper,
  drumBlock: BlockId,
  steps: number,
): string | undefined {
  const project = api.program.read();
  // A drum made by `set-drum` names the pitch block it plays for, which is found, not moved.
  if (project.blocks[drumBlock]?.name === 'music.pitch') return api.text.find('edit.setDrum');
  const reading = readSlot(project, drumBlock, 'drums.play-drum', 'drum');
  if (reading.kind !== 'plain') return cantEditWords(api, reading);
  const score = api.services.get<ScoreService>('score');
  const placeDrum = (instrument: string) => score.placeDrum(instrument);
  const drums = drumsOf(keeper);
  const current = drums.find((drum) => drum.block === drumBlock)?.instrument ?? '';
  const played = [...new Set(drums.map((drum) => drum.instrument))];
  const fromStep = drumStep(placeDrum(current));
  const next = chooseDrum(played, placeDrum, fromStep, steps);
  if (next === undefined || !next.startsWith(DRUM_PREFIX)) return undefined;
  const after = { drum: next.slice(DRUM_PREFIX.length) };
  api.program.apply(slotsStep(drumBlock, { drum: reading.value }, after, 'live-score.steps.drum'));
  for (const drum of drums) if (drum.block === drumBlock) drum.instrument = next;
  markChanged(keeper, drumBlock);
  return changedWords(api, drumName(next));
}

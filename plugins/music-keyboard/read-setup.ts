import { fractionToNumber, readFraction } from '@rbs/plugin-api';
import type { ProjectBlock } from '@rbs/plugin-api';
import type { MusicPitchesService } from '../music/services';
import type { FoundBlock } from '../tools/services';
import { keyId } from './tool-keys';
import type { ToolKey } from './tool-keys';

const QUARTERS_PER_WHOLE_NOTE = 4;

// A plugged block reads as no key.
function readKey(block: ProjectBlock, pitches: MusicPitchesService): ToolKey | undefined {
  const { pitch: slot, hz, drum } = block.slots ?? {};
  const pitch = block.name === 'music.pitch' ? pitches.readPitch(slot) : undefined;
  const semitone = pitch && pitches.semitonesOf(pitch);
  if (semitone !== undefined) return { kind: 'pitch', semitone };
  if (block.name === 'music.hertz' && typeof hz === 'number' && hz > 0) {
    return { kind: 'hertz', hertz: hz };
  }
  if (block.name === 'drums.play-drum' && typeof drum === 'string') return { kind: 'drum', drum };
  return undefined;
}

// Drums keep the order of their blocks.
function sortKey(key: ToolKey): number {
  if (key.kind === 'pitch') return key.semitone;
  return key.kind === 'hertz' ? key.hertz : 0;
}

function withoutRepeats(keys: readonly ToolKey[]): ToolKey[] {
  const seen = new Set<string>();
  return keys.filter((key) => {
    const isNew = !seen.has(keyId(key));
    seen.add(keyId(key));
    return isNew;
  });
}

/** The instrument of the first `set-instrument` in the tool block's mouth, which the keys play; undefined when there is none. */
export function readInstrument(setup: readonly FoundBlock[]): string | undefined {
  for (const { block } of setup) {
    const instrument = block.slots?.instrument;
    if (block.name === 'music.set-instrument' && typeof instrument === 'string') return instrument;
  }
  return undefined;
}

/** The tempo of the first `set-tempo` in the tool block's mouth, in quarter notes a minute; undefined when there is none, or a plugged block gives it. */
export function readTempo(
  setup: readonly FoundBlock[],
  isTempo: (bpm: number) => boolean,
): number | undefined {
  const slots = setup.find(({ block }) => block.name === 'music.set-tempo')?.block.slots;
  const { bpm, 'beat-value': beatValue = '1/4' } = slots ?? {};
  if (typeof bpm !== 'number') return undefined;
  if (typeof beatValue !== 'string' && typeof beatValue !== 'number') return undefined;
  const beat = readFraction(String(beatValue));
  if (beat === undefined) return undefined;
  const tempo = bpm * fractionToNumber(beat) * QUARTERS_PER_WHOLE_NOTE;
  return isTempo(tempo) ? tempo : undefined;
}

/** The keys the pitch, hertz and drum blocks in the tool block's mouth ask for: piano keys low to high, then drums, then hertz keys low to high. Each key shows once. */
export function readKeys(setup: readonly FoundBlock[], pitches: MusicPitchesService): ToolKey[] {
  const read = setup.map(({ block }) => readKey(block, pitches)).filter((key) => key !== undefined);
  const keys = withoutRepeats(read);
  const ofKind = (kind: ToolKey['kind']) =>
    keys
      .filter((key) => key.kind === kind)
      .toSorted((left, right) => sortKey(left) - sortKey(right));
  return [...ofKind('pitch'), ...ofKind('drum'), ...ofKind('hertz')];
}

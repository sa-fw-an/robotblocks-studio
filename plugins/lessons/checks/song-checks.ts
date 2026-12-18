import type { BlockId, Project } from '@rbs/plugin-api';
import { callsOfEachStart } from './action-calls';
import { actionsByName, blocksNamed, mouthChain } from './project-walk';

const SEMITONES_PER_OCTAVE = 12;
// Semitones above C (or do) for each plain name. Phrase Maker saves letters, a learner may type solfège.
const NAME_STEPS: Record<string, number> = {
  do: 0,
  re: 2,
  mi: 4,
  fa: 5,
  sol: 7,
  la: 9,
  ti: 11,
  c: 0,
  d: 2,
  e: 4,
  f: 5,
  g: 7,
  a: 9,
  b: 11,
};
const NAMES_LONGEST_FIRST = Object.keys(NAME_STEPS).toSorted(
  (first, second) => second.length - first.length,
);

// The three phrases of Twinkle Twinkle, as semitones above C0 in octave 4: do do sol sol la la sol, and so on.
const C4 = 4 * SEMITONES_PER_OCTAVE;
const TWINKLE_PHRASES: Record<string, readonly number[]> = {
  A1: [0, 0, 7, 7, 9, 9, 7].map((step) => C4 + step),
  A2: [5, 5, 4, 4, 2, 2, 0].map((step) => C4 + step),
  B: [7, 7, 5, 5, 4, 4, 2].map((step) => C4 + step),
};
// The song's form: the first phrases on the outside and B twice in the middle.
const TWINKLE_FORM = ['A1', 'A2', 'B', 'B', 'A1', 'A2'];

function accidentalSteps(text: string): number | undefined {
  if (/^[#♯]*$/.test(text)) return text.length;
  if (/^[b♭]+$/.test(text)) return -text.length;
  return undefined;
}

/** A saved pitch as semitones above C0, so `C` in octave 4 and `do` in octave 4 are the same note. */
export function pitchSemitones(name: string, octave: number): number | undefined {
  const lowerName = name.trim().toLowerCase();
  const plainName = NAMES_LONGEST_FIRST.find((candidate) => lowerName.startsWith(candidate));
  if (plainName === undefined) return undefined;
  const accidental = accidentalSteps(lowerName.slice(plainName.length));
  const step = NAME_STEPS[plainName];
  if (accidental === undefined || step === undefined) return undefined;
  return octave * SEMITONES_PER_OCTAVE + step + accidental;
}

function blockSemitones(project: Project, id: BlockId): number[] {
  const pitch = project.blocks[id]?.slots?.pitch;
  if (typeof pitch !== 'object' || pitch === null || Array.isArray(pitch)) return [];
  if (!('name' in pitch) || typeof pitch.name !== 'string' || typeof pitch.octave !== 'number')
    return [];
  const semitones = pitchSemitones(pitch.name, pitch.octave);
  return semitones === undefined ? [] : [semitones];
}

// The pitches of a chain in order, looking inside each note, as Phrase Maker saves one note per column.
function chainPitches(project: Project, chain: readonly BlockId[]): number[] {
  return chain.flatMap((id) => {
    const name = project.blocks[id]?.name;
    if (name === 'music.pitch') return blockSemitones(project, id);
    if (name === 'music.note') return chainPitches(project, mouthChain(project, id, 'do'));
    return [];
  });
}

function isSamePhrase(pitches: readonly number[], phrase: readonly number[]): boolean {
  return (
    pitches.length === phrase.length && pitches.every((pitch, index) => pitch === phrase[index])
  );
}

// Which phrase of the song each action plays, by action name.
function phraseOfAction(project: Project): Map<string, string> {
  const phrases = new Map<string, string>();
  for (const [actionName, id] of actionsByName(project)) {
    const pitches = chainPitches(project, mouthChain(project, id, 'do'));
    const phrase = Object.keys(TWINKLE_PHRASES).find((key) =>
      isSamePhrase(pitches, TWINKLE_PHRASES[key] ?? []),
    );
    if (phrase !== undefined) phrases.set(actionName, phrase);
  }
  return phrases;
}

/** True when the three phrases are saved as actions from Phrase Maker and a Start stack plays them as A1 A2 B B A1 A2. */
export function isTwinkleDone(project: Project): boolean {
  if (blocksNamed(project, ['phrase-maker.phrase-maker']).length === 0) return false;
  const phrases = phraseOfAction(project);
  const saved = new Set(phrases.values());
  if (Object.keys(TWINKLE_PHRASES).some((phrase) => !saved.has(phrase))) return false;
  return callsOfEachStart(project, TWINKLE_FORM.length).some((calls) => {
    const played = calls.map((call) => phrases.get(call) ?? '');
    return (
      played.length === TWINKLE_FORM.length &&
      played.every((phrase, index) => phrase === TWINKLE_FORM[index])
    );
  });
}

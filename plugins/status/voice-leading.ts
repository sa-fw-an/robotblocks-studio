import { pitchClass } from './chords';

/** One sounding pitch, as semitones above C0, and the voice that sings it, so the next chord can find the same voice. */
export type Voice = { voice: string; semitones: number };

/** A voice-leading fault between two chords, named as the text key of its warning. */
export type VoiceLeadingWarning =
  'parallelFifths' | 'parallelOctaves' | 'hiddenFifths' | 'hiddenOctaves';

type PerfectInterval = 'fifth' | 'octave';

// One voice from the chord before to the chord now.
type Move = { from: number; to: number };

const FIFTH = 7;
// A move bigger than a whole step is a leap.
const WHOLE_STEP = 2;

// A unison and every compound octave count as an octave; every compound fifth as a fifth.
function perfectInterval(one: number, other: number): PerfectInterval | undefined {
  const size = pitchClass(Math.abs(other - one));
  if (size === 0) return 'octave';
  if (size === FIFTH) return 'fifth';
  return undefined;
}

function moveOf(voice: Voice, before: readonly Voice[]): Move | undefined {
  const earlier = before.find((other) => other.voice === voice.voice);
  return earlier === undefined ? undefined : { from: earlier.semitones, to: voice.semitones };
}

function isSimilarMotion(one: Move, other: Move): boolean {
  const oneMove = one.to - one.from;
  const otherMove = other.to - other.from;
  return oneMove !== 0 && otherMove !== 0 && Math.sign(oneMove) === Math.sign(otherMove);
}

// Two voices that move the same way from one perfect interval to the same one again.
function parallelOf(one: Move, other: Move): VoiceLeadingWarning | undefined {
  if (!isSimilarMotion(one, other)) return undefined;
  const was = perfectInterval(one.from, other.from);
  const now = perfectInterval(one.to, other.to);
  if (was === undefined || was !== now) return undefined;
  return now === 'fifth' ? 'parallelFifths' : 'parallelOctaves';
}

function findParallels(moves: readonly Move[]): VoiceLeadingWarning[] {
  const found: VoiceLeadingWarning[] = [];
  moves.forEach((one, index) => {
    for (const other of moves.slice(index + 1)) {
      const parallel = parallelOf(one, other);
      if (parallel !== undefined) found.push(parallel);
    }
  });
  return found;
}

// The lowest and highest voice now, with how each moved; undefined when either is new or there is one voice.
function outerMoves(before: readonly Voice[], after: readonly Voice[]): [Move, Move] | undefined {
  const lowToHigh = [...after].sort((low, high) => low.semitones - high.semitones);
  const bassVoice = lowToHigh[0];
  const topVoice = lowToHigh.at(-1);
  if (bassVoice === undefined || topVoice === undefined || bassVoice === topVoice) return undefined;
  const bass = moveOf(bassVoice, before);
  const top = moveOf(topVoice, before);
  return bass === undefined || top === undefined ? undefined : [bass, top];
}

// The outer voices move the same way into a fifth or octave they did not form before, and the top voice leaps.
function findHidden(
  before: readonly Voice[],
  after: readonly Voice[],
): VoiceLeadingWarning | undefined {
  const outer = outerMoves(before, after);
  if (outer === undefined) return undefined;
  const [bass, top] = outer;
  if (!isSimilarMotion(bass, top) || Math.abs(top.to - top.from) <= WHOLE_STEP) return undefined;
  const was = perfectInterval(bass.from, top.from);
  const now = perfectInterval(bass.to, top.to);
  if (now === undefined || was === now) return undefined;
  return now === 'fifth' ? 'hiddenFifths' : 'hiddenOctaves';
}

/** The parallel fifths and octaves between any two voices, and the hidden ones between the outer voices, from one chord to the next. */
export function findVoiceLeadingWarnings(
  before: readonly Voice[],
  now: readonly Voice[],
): VoiceLeadingWarning[] {
  const moves = now.flatMap((voice) => moveOf(voice, before) ?? []);
  const hidden = findHidden(before, now);
  const warnings = hidden === undefined ? findParallels(moves) : [...findParallels(moves), hidden];
  return [...new Set(warnings)];
}

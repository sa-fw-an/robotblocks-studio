import type { HeardNote } from './example-record.ts';

/** The notes of both runs, lined up voice by voice. */
export type NoteMatch = {
  v3Count: number;
  // Our notes up to our last note that has a v3 partner, since v3 often falls behind and plays fewer.
  oursCount: number;
  // Same pitch (to 10 cents) or the same drum, in the same order within a voice.
  matched: number;
  sameInstrument: number;
  sameLength: number;
  // How much the gap from one matched note to the next differs between the apps, as a median.
  medianGapMs: number;
  // The first place the voices part, in words.
  firstDifference: string;
};

// Only notes this long after each app's first note are compared, as each app starts and stops in its own way.
const WINDOW_SECONDS = 17;
// Our run has no slowdown, so a few more seconds of it may hold the notes v3 played late.
const OURS_EXTRA_SECONDS = 3;
// Long voices are cut here, which keeps the line-up quick.
const MOST_NOTES_PER_VOICE = 300;
const CENTS_PER_STEP = 10;
const SAME_LENGTH_SECONDS = 0.03;
const SAME_LENGTH_SHARE = 0.1;
const MS_PER_SECOND = 1000;

type Pair = [HeardNote, HeardNote];
type VoiceMatch = { pairs: Pair[]; extra: number; firstDifference: string };

function median(values: number[]): number {
  const sorted = values.toSorted((first, second) => first - second);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function describe(note: HeardNote | undefined): string {
  if (note === undefined) return 'nothing';
  const pitch = note.hz === null ? 'drum' : `${note.hz.toFixed(1)} Hz`;
  return `${note.at.toFixed(2)} s ${pitch} ${note.instrument} ${note.length.toFixed(3)} s`;
}

// A drum hit matches any drum hit of the same instrument; a note matches the same pitch to 10 cents.
function tokenOf(note: HeardNote): string {
  if (note.hz === null) return `drum ${note.instrument}`;
  return String(Math.round((1200 * Math.log2(note.hz / 440)) / CENTS_PER_STEP));
}

// Each voice's notes from the app's first note, oldest first.
function voicesOf(notes: HeardNote[], seconds: number): HeardNote[][] {
  const first = Math.min(...notes.map((note) => note.at));
  const voices = new Map<string, HeardNote[]>();
  for (const note of notes.toSorted((one, other) => one.at - other.at)) {
    if (note.at - first > seconds) continue;
    const voice = voices.get(note.voice) ?? [];
    if (voice.length < MOST_NOTES_PER_VOICE) voice.push({ ...note, at: note.at - first });
    voices.set(note.voice, voice);
  }
  return [...voices.values()];
}

// The longest run of notes both voices play in the same order (a longest common subsequence).
function lineUp(v3: HeardNote[], ours: HeardNote[]): VoiceMatch {
  const [v3Tokens, ourTokens] = [v3.map(tokenOf), ours.map(tokenOf)];
  const lengths = Array.from({ length: v3.length + 1 }, () =>
    new Array<number>(ours.length + 1).fill(0),
  );
  for (let i = v3.length - 1; i >= 0; i -= 1) {
    for (let j = ours.length - 1; j >= 0; j -= 1) {
      const row = lengths[i] ?? [];
      const isSame = v3Tokens[i] === ourTokens[j];
      row[j] = isSame
        ? lengthAt(lengths, i + 1, j + 1) + 1
        : Math.max(lengthAt(lengths, i + 1, j), lengthAt(lengths, i, j + 1));
    }
  }
  return walk(v3, ours, lengths);
}

function lengthAt(lengths: number[][], i: number, j: number): number {
  return lengths[i]?.[j] ?? 0;
}

// Walks both voices along the longest common run, counting our notes v3 lacks.
function walk(v3: HeardNote[], ours: HeardNote[], lengths: number[][]): VoiceMatch {
  const pairs: Pair[] = [];
  const differences: string[] = [];
  let [i, j, extra] = [0, 0, 0];
  for (;;) {
    const [v3Note, ourNote] = [v3[i], ours[j]];
    if (v3Note === undefined || ourNote === undefined) break;
    if (tokenOf(v3Note) === tokenOf(ourNote)) {
      pairs.push([v3Note, ourNote]);
      [i, j] = [i + 1, j + 1];
      continue;
    }
    differences.push(`v3 ${describe(v3Note)} / ours ${describe(ourNote)}`);
    const isV3Skipped = lengthAt(lengths, i + 1, j) >= lengthAt(lengths, i, j + 1);
    if (isV3Skipped) i += 1;
    else [j, extra] = [j + 1, extra + 1];
  }
  if (i < v3.length) differences.push(`v3 ${describe(v3[i])} / ours nothing`);
  return { pairs, extra, firstDifference: differences[0] ?? '' };
}

// Each v3 voice is paired with the unpaired voice of ours that shares the most notes with it.
function pairVoices(v3Voices: HeardNote[][], ourVoices: HeardNote[][]): VoiceMatch[] {
  const unpaired = new Set(ourVoices);
  return v3Voices.map((v3) => {
    let best: { voice: HeardNote[]; match: VoiceMatch } | undefined;
    for (const voice of unpaired) {
      const match = lineUp(v3, voice);
      if (best === undefined || match.pairs.length > best.match.pairs.length)
        best = { voice, match };
    }
    if (best === undefined)
      return { pairs: [], extra: 0, firstDifference: `v3 ${describe(v3[0])} / ours nothing` };
    unpaired.delete(best.voice);
    return best.match;
  });
}

function isSameLength([v3, ours]: Pair): boolean {
  const gap = Math.abs(v3.length - ours.length);
  return gap <= SAME_LENGTH_SECONDS || gap <= v3.length * SAME_LENGTH_SHARE;
}

function gapChanges(pairs: Pair[]): number[] {
  return pairs.slice(1).map(([v3, ours], index) => {
    const [v3Before, oursBefore] = pairs[index] ?? [v3, ours];
    return Math.abs(ours.at - oursBefore.at - (v3.at - v3Before.at));
  });
}

/** Lines up the notes of both runs, voice by voice, ignoring a steady delay or slowdown in either app. */
export function matchNotes(v3Notes: HeardNote[], ourNotes: HeardNote[]): NoteMatch {
  const v3Voices = voicesOf(v3Notes, WINDOW_SECONDS);
  const ourVoices = voicesOf(ourNotes, WINDOW_SECONDS + OURS_EXTRA_SECONDS);
  const matches = pairVoices(v3Voices, ourVoices);
  const pairs = matches.flatMap((match) => match.pairs);
  const pairedOurs = new Set(pairs.map(([, ours]) => ours));
  const unpairedVoices = ourVoices.filter((voice) => !voice.some((note) => pairedOurs.has(note)));
  const extra = matches.reduce((sum, match) => sum + match.extra, 0);
  const extraVoices = unpairedVoices.flat().filter((note) => note.at <= WINDOW_SECONDS).length;
  return {
    v3Count: v3Voices.flat().length,
    oursCount: pairs.length + extra + extraVoices,
    matched: pairs.length,
    sameInstrument: pairs.filter(([v3, ours]) => v3.instrument === ours.instrument).length,
    sameLength: pairs.filter(isSameLength).length,
    medianGapMs: median(matches.flatMap((match) => gapChanges(match.pairs))) * MS_PER_SECOND,
    firstDifference:
      matches.map((match) => match.firstDifference).find((text) => text !== '') ??
      (extraVoices > 0
        ? `ours has a voice v3 lacks, from ${describe(unpairedVoices.flat()[0])}`
        : ''),
  };
}

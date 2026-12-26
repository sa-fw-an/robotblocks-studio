import { divideFractions, makeFraction, readFraction, subtractFractions } from '@rbs/plugin-api';
import type { Fraction, Project, SentMessage } from '@rbs/plugin-api';
import { findLyrics, makeSyllableReader } from './lyrics';
import type { LyricsOf } from './lyrics';
import { barLengthOf } from './measures';
import { pickupOfStack } from './pickup';
import { readChange } from './played-changes';
import { readNotePlayed, textIn } from './played-notes';
import type { NotePlayed } from './played-notes';
import type { ScoreLyric, ScoreMeter, SungNote } from './services';

// One thread, and how it counts bars: from `barsFrom` whole notes on, each `barLength` long.
type SingingThread = {
  stack: string;
  name: string;
  barsFrom: Fraction;
  barLength: Fraction;
  hasPlayed: boolean;
  // A new meter starts a new bar at the next note.
  isMeterNew: boolean;
  readSyllables: (lines: readonly string[]) => ScoreLyric[];
};

function makeThread(project: Project, meter: ScoreMeter, started: SentMessage): SingingThread {
  const stack = textIn(started.data, 'stack');
  return {
    stack,
    name: textIn(started.data, 'name'),
    barsFrom: pickupOfStack(project, stack) ?? makeFraction(0, 1),
    barLength: barLengthOf(meter),
    hasPlayed: false,
    isMeterNew: false,
    readSyllables: makeSyllableReader(),
  };
}

function hearMeter(thread: SingingThread, meter: ScoreMeter): void {
  const barLength = barLengthOf(meter);
  const isSame =
    barLength.top === thread.barLength.top && barLength.bottom === thread.barLength.bottom;
  if (isSame) return;
  thread.barLength = barLength;
  thread.isMeterNew = thread.hasPlayed;
}

function startsBar(thread: SingingThread, start: Fraction): boolean {
  if (thread.isMeterNew) thread.barsFrom = start;
  thread.isMeterNew = false;
  thread.hasPlayed = true;
  // A fraction is always reduced, so a whole number of bars has a bottom of 1.
  return divideFractions(subtractFractions(start, thread.barsFrom), thread.barLength).bottom === 1;
}

// Finding the words reads every block, so it is done again only after the project changed.
function followLyrics(readProject: () => Project): LyricsOf {
  let project: Project | undefined;
  let lyricsOf: LyricsOf = () => [];
  return (blocks) => {
    const projectNow = readProject();
    if (projectNow !== project) lyricsOf = findLyrics(projectNow);
    project = projectNow;
    return lyricsOf(blocks);
  };
}

function sungNote(thread: SingingThread, played: NotePlayed, lines: string[]): SungNote {
  const isRest = played.pitches.length === 0;
  return {
    thread: played.thread,
    stack: thread.stack,
    name: thread.name,
    // The note block itself comes last, after the blocks of notes a tie joined.
    block: played.blocks.at(-1) ?? '',
    at: played.start,
    seconds: played.length,
    isRest,
    isBarStart: startsBar(thread, readFraction(played.wholeNotesPlayed) ?? makeFraction(0, 1)),
    lyrics: isRest ? [] : thread.readSyllables(lines),
    verseCount: isRest ? 0 : lines.length,
  };
}

/** Reads one run's messages in order, and gives each played note with the words sung on it. `meter` is the one the project starts in. */
export function readSungNotes(
  readProject: () => Project,
  meter: ScoreMeter,
): (message: SentMessage) => SungNote | undefined {
  const lyricsOf = followLyrics(readProject);
  // Thread ids count up from 1 in the order threads start, one `run.threadStarted` each.
  const threads: SingingThread[] = [];
  return (message) => {
    if (message.name === 'run.threadStarted') {
      threads.push(makeThread(readProject(), meter, message));
      return undefined;
    }
    const changed = readChange(message);
    const changedThread = changed === undefined ? undefined : threads[changed.thread - 1];
    if (changedThread !== undefined && changed?.change.meter !== undefined) {
      hearMeter(changedThread, changed.change.meter);
    }
    const played = message.name === 'music.notePlayed' ? readNotePlayed(message.data) : undefined;
    const thread = played === undefined ? undefined : threads[played.thread - 1];
    if (played === undefined || thread === undefined) return undefined;
    return sungNote(thread, played, lyricsOf(played.blocks));
  };
}

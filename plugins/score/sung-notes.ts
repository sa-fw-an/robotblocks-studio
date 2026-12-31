import { divideFractions, makeFraction, readFraction, subtractFractions } from '@rbs/plugin-api';
import type { Fraction, Project, SentMessage } from '@rbs/plugin-api';
import type { StartingMusic } from '../music/services';
import { findLyrics, makeSyllableReader } from './lyrics';
import type { LyricsOf } from './lyrics';
import { barLengthOf, scoreMeter } from './measures';
import { isSameMeter } from './part-events';
import { pickupIn, pickupOfStack } from './pickup';
import { readChange } from './played-changes';
import { readNotePlayed, textIn } from './played-notes';
import type { ReadNote } from './played-notes';
import type { ScoreLyric, ScoreMeter, SungNote } from './services';

// One thread, and how it counts bars: from `barsFrom` whole notes on, in `meter`.
type SingingThread = {
  stack: string;
  name: string;
  pickup: Fraction | undefined;
  // Not known before the first note, since its meter says whether the pickup fits a bar.
  barsFrom: Fraction | undefined;
  meter: ScoreMeter;
  // The meter last set: a new one starts a new bar at the next note.
  nextMeter: ScoreMeter;
  readSyllables: (lines: readonly string[]) => ScoreLyric[];
};

function makeThread(project: Project, meter: ScoreMeter, started: SentMessage): SingingThread {
  const stack = textIn(started.data, 'stack');
  return {
    stack,
    name: textIn(started.data, 'name'),
    pickup: pickupOfStack(project, stack),
    barsFrom: undefined,
    meter,
    nextMeter: meter,
    readSyllables: makeSyllableReader(),
  };
}

function startsBar(thread: SingingThread, start: Fraction): boolean {
  const { meter, nextMeter, pickup } = thread;
  let barsFrom = thread.barsFrom ?? pickupIn(nextMeter, pickup) ?? makeFraction(0, 1);
  if (thread.barsFrom !== undefined && !isSameMeter(meter, nextMeter)) barsFrom = start;
  thread.barsFrom = barsFrom;
  thread.meter = nextMeter;
  // A fraction is always reduced, so a whole number of bars has a bottom of 1.
  return divideFractions(subtractFractions(start, barsFrom), barLengthOf(nextMeter)).bottom === 1;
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

function sungNote(thread: SingingThread, played: ReadNote, lines: string[]): SungNote {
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
  meter: StartingMusic['meter'],
): (message: SentMessage) => SungNote | undefined {
  const lyricsOf = followLyrics(readProject);
  // Thread ids count up from 1 in the order threads start, one `run.threadStarted` each.
  const threads: SingingThread[] = [];
  return (message) => {
    if (message.name === 'run.threadStarted') {
      threads.push(makeThread(readProject(), scoreMeter(meter), message));
      return undefined;
    }
    const changed = readChange(message);
    const changedThread = changed === undefined ? undefined : threads[changed.thread - 1];
    if (changedThread !== undefined && changed?.change.meter !== undefined) {
      changedThread.nextMeter = changed.change.meter;
    }
    const played = message.name === 'music.notePlayed' ? readNotePlayed(message.data) : undefined;
    const thread = played === undefined ? undefined : threads[played.thread - 1];
    if (played === undefined || thread === undefined) return undefined;
    return sungNote(thread, played, lyricsOf(played.blocks));
  };
}

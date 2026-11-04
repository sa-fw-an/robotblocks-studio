import { makeFraction } from '@rbs/plugin-api';
import type { AbcToken } from './abc-tokens';
import { newBar } from './abc-voice';
import type { AbcBar, AbcVoice } from './abc-voice';

type BarToken = Extract<AbcToken, { kind: 'bar' }>;

const NO_TIME = makeFraction(0, 1);

function isEmpty(bar: AbcBar): boolean {
  const { notes, changes, length, repeat } = bar;
  return (
    notes.length === 0 && changes.length === 0 && length.top === 0 && repeat.jumps.length === 0
  );
}

// A bar line with nothing before it, like the `|:` a tune starts with, makes no bar: its repeat
// end goes to the bar before, and its repeat start to the next bar.
function keepBar(voice: AbcVoice, endsRepeat: number): void {
  const bar = voice.bar;
  if (!isEmpty(bar)) {
    voice.bars.push({ ...bar, repeat: { ...bar.repeat, endsRepeat } });
    return;
  }
  const before = voice.bars.at(-1);
  if (endsRepeat > 0 && before !== undefined) before.repeat.endsRepeat = endsRepeat;
}

/** A bar line ends the bar and starts the next. A repeat sign or a double bar line ends an ending. */
export function playBarLine(voice: AbcVoice, token: BarToken): void {
  const wasEmpty = isEmpty(voice.bar);
  const isRepeatStart = token.startsRepeat || (wasEmpty && voice.bar.repeat.startsRepeat);
  keepBar(voice, token.endsRepeat);
  if (token.endsRepeat > 0 || token.endsSection || token.startsRepeat) voice.endings = [];
  voice.bar = newBar(voice.endings, isRepeatStart);
  voice.at = NO_TIME;
  voice.barAccidentals = new Map();
  voice.lastSound = undefined;
}

/** `[1` or `|2`: the bar now starting, and the ones after it, are in this ending, until a repeat
 * sign or a double bar line. */
export function startEnding(voice: AbcVoice, numbers: number[]): void {
  voice.endings = numbers;
  voice.bar.repeat.endings = numbers;
}

/** The voice's last bar, kept when it has anything in it. */
export function endVoice(voice: AbcVoice): void {
  keepBar(voice, 0);
  voice.bar = newBar([], false);
}

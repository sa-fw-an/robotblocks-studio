import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { makeMeter } from '../../../plugins/meter-tool/meter-model';
import { block, noteOf, times } from './music-rhythm-project';
import { exactStarts, printTimes, runStacks } from './music-rhythm-timing';

const MOST_BEATS = 16;

// The beats of one bar of quarter notes, from 1, that music's `on-weak-beat` runs on.
async function weakBeatsInMusic(beats: number): Promise<number[]> {
  const { messages } = await runStacks(
    [
      [
        block('music.set-meter', { beats, value: '1/4' }),
        block('music.on-weak-beat', { action: 'tick' }),
        ...times(beats, noteOf('1/4')),
      ],
    ],
    { tick: [block('logic.print', { value: 'tick' })] },
  );
  const starts = exactStarts(Array.from({ length: beats }, () => '1/4'));
  return printTimes(messages).map((time) => starts.indexOf(time ?? -1) + 1);
}

test('a new meter in the Meter tool is strong on the beats music leaves out of its weak ones, for 1 to 16 beats', async () => {
  for (let beats = 1; beats <= MOST_BEATS; beats++) {
    const { strongBeats } = makeMeter(beats, makeFraction(1, 4));
    const weakBeats = Array.from({ length: beats }, (_beat, index) => index + 1).filter(
      (beat) => !strongBeats.includes(beat),
    );

    expect(await weakBeatsInMusic(beats), `${String(beats)} beats`).toEqual(weakBeats);
  }
});

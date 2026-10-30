import type { PlainValue } from '@rbs/plugin-api';

/** One number slot of an effect block: the value the Timbre tool starts it at, and its slider's ends. */
type EffectSetting = { slot: string; start: number; min: number; max: number; step: number };

/** An effect block from the music plugin that a timbre can hold, as v3's Effects tab adds it (timbre.js `_effects`). */
export type TimbreEffect = { kind: string; block: string; settings: EffectSetting[] };

// v3's Effects tab adds these blocks with these numbers; most of its sliders go from 0 to 100.
const RATE = { slot: 'rate', min: 0.5, max: 100, step: 0.5 };
const STRENGTH = { min: 0, max: 100, step: 1 };

/** The five effects, in the order v3's Effects tab lists them. */
export const EFFECTS: TimbreEffect[] = [
  {
    kind: 'tremolo',
    block: 'music.tremolo',
    settings: [
      { ...RATE, start: 10 },
      { ...STRENGTH, slot: 'depth', start: 50 },
    ],
  },
  {
    kind: 'vibrato',
    block: 'music.vibrato',
    settings: [{ slot: 'intensity', start: 5, min: 0, max: 25, step: 1 }],
  },
  {
    kind: 'chorus',
    block: 'music.chorus',
    settings: [
      { ...RATE, start: 2 },
      { ...STRENGTH, slot: 'delay', start: 4 },
      { ...STRENGTH, slot: 'depth', start: 70 },
    ],
  },
  {
    kind: 'phaser',
    block: 'music.phaser',
    settings: [
      { ...RATE, start: 5 },
      { slot: 'octaves', start: 3, min: 1, max: 10, step: 1 },
      { slot: 'base', start: 100, min: 1, max: 1000, step: 1 },
    ],
  },
  {
    kind: 'distortion',
    block: 'music.distortion',
    settings: [{ ...STRENGTH, slot: 'amount', start: 40 }],
  },
];

/** The vibrato block's rate is a note value; v3's Effects tab starts it at 1/16. */
const VIBRATO_RATE_START = '1/16';

/** The note values the vibrato rate list offers, as v3's rate slider steps through them. */
export const VIBRATO_RATES = ['1/64', '1/48', '1/32', '1/16', '1/12', '1/8', '1/4', '1/2', '1'];

/** The slots the tool gives a new effect block, and the values a missing slot reads as. */
export function effectStarts(blockName: string): Record<string, PlainValue> {
  const effect = EFFECTS.find((each) => each.block === blockName);
  if (effect === undefined) return {};
  const starts: Record<string, PlainValue> = Object.fromEntries(
    effect.settings.map((setting) => [setting.slot, setting.start]),
  );
  if (effect.kind === 'vibrato') starts.rate = VIBRATO_RATE_START;
  return starts;
}

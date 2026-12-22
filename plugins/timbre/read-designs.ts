import type { Project, ProjectBlock } from '@rbs/plugin-api';
import type { SoundEffect, SynthDesign } from '../sound/services';
import { FILTER_KINDS, ROLLOFFS, SYNTH_BLOCKS, WAVES } from './design-parts';
import { effectStarts } from './effect-parts';
import { findStackTops, listMouth } from './mouth-chain';
import { fillPlugged } from './plugged-values';
import type { PluggedValues } from './plugged-values';
import { TIMBRE_BLOCKS } from './timbre-blocks';

/** A timbre block's instrument: its full instrument name and its design. */
export type NamedDesign = { instrument: string; design: SynthDesign };

// Envelope slots count 0 to 100: hundredths of a second, and a sustain level in percent.
const PERCENT = 100;
// A vibrato rate that isn't a usable note value wobbles as the starting rate of 1/16 does.
const VIBRATO_HZ = 16;

/** One slot of a block inside a timbre. A plugged block that gave nothing, or no saved value, reads as the block's default. */
export function readSlot(block: ProjectBlock, slot: string): unknown {
  const saved = block.slots?.[slot];
  if (typeof saved === 'number' || typeof saved === 'string') return saved;
  return TIMBRE_BLOCKS[block.name]?.slots?.[slot]?.default ?? effectStarts(block.name)[slot];
}

function readNumber(block: ProjectBlock, slot: string): number {
  const value = readSlot(block, slot);
  return typeof value === 'number' ? value : 0;
}

function readChoice<Choice>(
  block: ProjectBlock,
  slot: string,
  choices: readonly [Choice, ...Choice[]],
): Choice {
  const value = readSlot(block, slot);
  return choices.find((choice) => choice === value) ?? choices[0];
}

function readSynth(block: ProjectBlock): SynthDesign['synth'] {
  switch (block.name) {
    case 'timbre.am-synth':
      return { kind: 'am', harmonicity: readNumber(block, 'harmonicity') };
    case 'timbre.fm-synth':
      return {
        kind: 'fm',
        modulationIndex: readNumber(block, 'modulation'),
        harmonicity: readNumber(block, 'harmonicity'),
      };
    case 'timbre.duo-synth': {
      const vibrato = { depth: readNumber(block, 'intensity'), rateHz: readNumber(block, 'rate') };
      return { kind: 'duo', vibrato };
    }
    default: {
      const wave = readChoice(block, 'type', WAVES);
      return { kind: 'oscillator', wave, partialCount: readNumber(block, 'partials') };
    }
  }
}

function readEnvelope(block: ProjectBlock): SynthDesign['envelope'] {
  return {
    attack: readNumber(block, 'attack') / PERCENT,
    decay: readNumber(block, 'decay') / PERCENT,
    sustain: readNumber(block, 'sustain') / PERCENT,
    release: readNumber(block, 'release') / PERCENT,
  };
}

/** What one filter block inside a timbre sets. */
export function readFilter(block: ProjectBlock): SynthDesign['filters'][number] {
  return {
    kind: readChoice(block, 'type', FILTER_KINDS),
    rolloff: readChoice(block, 'rolloff', ROLLOFFS),
    hz: readNumber(block, 'frequency'),
  };
}

/** How loud one partial block makes its harmonic, 0 to 1. */
export function readPartial(block: ProjectBlock): number {
  return readNumber(block, 'weight');
}

// Each effect block inside a timbre adds its effect to every note of the instrument, in order.
function readEffect(block: ProjectBlock): SoundEffect[] {
  const read = (slot: string) => readNumber(block, slot);
  switch (block.name) {
    case 'music.tremolo':
      return [{ kind: 'tremolo', rateHz: read('rate'), depth: read('depth') }];
    case 'music.chorus':
      return [
        { kind: 'chorus', rateHz: read('rate'), delayMs: read('delay'), depth: read('depth') },
      ];
    case 'music.phaser':
      return [
        { kind: 'phaser', rateHz: read('rate'), octaves: read('octaves'), baseHz: read('base') },
      ];
    case 'music.distortion':
      return [{ kind: 'distortion', amount: read('amount') }];
    default:
      return [];
  }
}

// A timbre plays a vibrato rate of 1/16 as 16 wobbles a second, not in time with the tempo.
function readVibrato(block: ProjectBlock): NonNullable<SynthDesign['vibrato']> {
  const [top = 1, bottom = 1] = String(readSlot(block, 'rate')).split('/').map(Number);
  const rateHz = bottom / top;
  const isUsable = Number.isFinite(rateHz) && rateHz > 0;
  return { depth: readNumber(block, 'intensity'), rateHz: isUsable ? rateHz : VIBRATO_HZ };
}

function isSynthBlock(block: ProjectBlock): boolean {
  return SYNTH_BLOCKS.some((name) => name === block.name);
}

/** The design the blocks inside a timbre block make. Without a synth or envelope block, each block's defaults count. */
export function readDesign(blocks: readonly ProjectBlock[]): SynthDesign {
  const named = (name: string) => blocks.filter((block) => block.name === name);
  const vibrato = named('music.vibrato').at(-1);
  return {
    synth: readSynth(blocks.findLast(isSynthBlock) ?? { name: 'timbre.oscillator' }),
    partials: named('timbre.partial').map(readPartial),
    envelope: readEnvelope(named('timbre.envelope').at(-1) ?? { name: 'timbre.envelope' }),
    filters: named('timbre.filter').map(readFilter),
    effects: blocks.flatMap(readEffect),
    vibrato: vibrato === undefined ? undefined : readVibrato(vibrato),
  };
}

/** The instrument a timbre block makes, named as the instrument slot reads typed text: `My Bell` gives `timbre.my-bell`. */
export function instrumentOf(timbre: ProjectBlock): string {
  const name = String(readSlot(timbre, 'name'));
  return `timbre.${name.trim().toLowerCase().replaceAll(' ', '-')}`;
}

/** Every timbre block's instrument in the project, in stack order, with these values in its plugged slots. */
export function readDesigns(project: Project, values: PluggedValues): NamedDesign[] {
  return findStackTops(project, 'timbre.timbre').flatMap((top) => {
    const timbre = project.blocks[top];
    if (timbre === undefined) return [];
    const blocks = listMouth(project, top).map((link) => fillPlugged(link, values).block);
    return [{ instrument: instrumentOf(timbre), design: readDesign(blocks) }];
  });
}

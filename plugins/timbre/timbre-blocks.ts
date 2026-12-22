import type { BlockDefinition } from '@rbs/plugin-api';
import amSynthBlock from './blocks/am-synth';
import duoSynthBlock from './blocks/duo-synth';
import envelopeBlock from './blocks/envelope';
import filterBlock from './blocks/filter';
import fmSynthBlock from './blocks/fm-synth';
import oscillatorBlock from './blocks/oscillator';
import partialBlock from './blocks/partial';
import timbreBlock from './blocks/timbre';
import weightedPartialsBlock from './blocks/weighted-partials';

/** Every block of this plugin by full name, in palette order, so a slot with no saved value reads as its default. */
export const TIMBRE_BLOCKS: Record<string, BlockDefinition> = {
  'timbre.timbre': timbreBlock,
  'timbre.oscillator': oscillatorBlock,
  'timbre.am-synth': amSynthBlock,
  'timbre.fm-synth': fmSynthBlock,
  'timbre.duo-synth': duoSynthBlock,
  'timbre.envelope': envelopeBlock,
  'timbre.filter': filterBlock,
  'timbre.partial': partialBlock,
  'timbre.weighted-partials': weightedPartialsBlock,
};

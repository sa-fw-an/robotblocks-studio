import { AMSynth, DuoSynth, FMSynth, Filter, Synth } from 'tone';
import type { InputNode } from 'tone';
import type { SynthDesign } from './services';
import type { VoiceRequest } from './sound-output';
import { FULL_AMOUNT } from './tone-effects';
import { startPitchedVoice } from './tone-synths';
import type { PitchedSynth } from './tone-synths';
import type { ToneVoice } from './tone-voice';

type DesignFilter = SynthDesign['filters'][number];

// The shelves and the peak make their part of the sound this much louder. The other kinds have no gain.
const BOOST_DECIBELS = 12;

// Tone plays a steeper rolloff through more filters in a row, and each of them adds the gain again.
const FILTERS_IN_A_ROW = { '-12': 1, '-24': 2, '-48': 3, '-96': 4 };

// A timbre makes a Tone Synth, AMSynth, FMSynth or DuoSynth.
function makeSynth(design: SynthDesign): PitchedSynth {
  const { synth, envelope } = design;
  switch (synth.kind) {
    case 'oscillator':
      return new Synth({
        envelope,
        oscillator: { type: synth.wave, partialCount: synth.partialCount },
      });
    case 'am':
      return new AMSynth({ envelope, harmonicity: synth.harmonicity });
    case 'fm':
      return new FMSynth({
        envelope,
        modulationIndex: synth.modulationIndex,
        harmonicity: synth.harmonicity,
      });
    case 'duo':
      return new DuoSynth({
        vibratoRate: synth.vibrato.rateHz,
        vibratoAmount: synth.vibrato.depth / FULL_AMOUNT,
        voice0: { envelope },
        voice1: { envelope },
      });
  }
}

// The timbre's own effects come first. The note's own vibrato and partials win.
function withDesignEffects(design: SynthDesign, request: VoiceRequest): VoiceRequest {
  return {
    ...request,
    vibrato: request.vibrato ?? design.vibrato,
    partials: request.partials ?? design.partials,
    effects: [...design.effects, ...(request.effects ?? [])],
  };
}

function makeFilter({ kind, rolloff, hz }: DesignFilter): Filter {
  const gain = BOOST_DECIBELS / FILTERS_IN_A_ROW[rolloff];
  return new Filter({ type: kind, rolloff, frequency: hz, gain });
}

/** Starts one voice of a designed synth at its clock time, through its filters, effects and pan, into `output`. */
export function startDesignedVoice(
  design: SynthDesign,
  request: VoiceRequest,
  output: InputNode,
): ToneVoice {
  const synth = makeSynth(design);
  const filters = design.filters.map(makeFilter);
  return startPitchedVoice(synth, filters, withDesignEffects(design, request), output);
}

import { AMSynth, DuoSynth, FMSynth, Filter, Synth } from 'tone';
import type { InputNode } from 'tone';
import type { SynthDesign } from './services';
import { RELEASE_SECONDS } from './sound-output';
import type { VoiceRequest } from './sound-output';
import { startPitchedVoice } from './tone-synths';
import type { PitchedSynth } from './tone-synths';
import type { ToneVoice } from './tone-voice';

// The duo's vibrato depth comes as 0 to 100; Tone counts from 0 to 1.
const FULL_DEPTH = 100;

// Voices are counted as silent RELEASE_SECONDS after they end, so no release may be longer (07 §12.1).
function envelopeOf(design: SynthDesign): SynthDesign['envelope'] {
  return { ...design.envelope, release: Math.min(design.envelope.release, RELEASE_SECONDS) };
}

// v3's timbre makes a Tone Synth, AMSynth, FMSynth or DuoSynth (synthutils.js _createCustomSynth).
function makeSynth(design: SynthDesign): PitchedSynth {
  const envelope = envelopeOf(design);
  const { synth } = design;
  switch (synth.kind) {
    case 'oscillator':
      return new Synth({
        envelope,
        oscillator: { type: synth.wave, partialCount: synth.partialCount },
      });
    case 'am':
      return new AMSynth({ envelope, harmonicity: synth.harmonicity });
    case 'fm':
      return new FMSynth({ envelope, modulationIndex: synth.modulationIndex });
    case 'duo':
      return new DuoSynth({
        vibratoRate: synth.vibrato.rateHz,
        vibratoAmount: synth.vibrato.depth / FULL_DEPTH,
        voice0: { envelope },
        voice1: { envelope },
      });
  }
}

// Partials replace the wave's own harmonics, on every oscillator that sounds the note.
function setPartials(synth: PitchedSynth, partials: number[]): void {
  if (partials.length === 0) return;
  if (synth instanceof DuoSynth) {
    synth.voice0.oscillator.partials = partials;
    synth.voice1.oscillator.partials = partials;
    return;
  }
  synth.oscillator.partials = partials;
}

// The timbre's own effects come first and the note's own vibrato wins, as v3's turtle-singer.js applies them.
function withDesignEffects(design: SynthDesign, request: VoiceRequest): VoiceRequest {
  return {
    ...request,
    vibrato: request.vibrato ?? design.vibrato,
    effects: [...design.effects, ...(request.effects ?? [])],
  };
}

/** Starts one voice of a designed synth at its clock time, through its filters, effects and pan, into `output`. */
export function startDesignedVoice(
  design: SynthDesign,
  request: VoiceRequest,
  output: InputNode,
): ToneVoice {
  const synth = makeSynth(design);
  setPartials(synth, design.partials);
  const filters = design.filters.map(
    (filter) => new Filter(filter.hz, filter.kind, filter.rolloff),
  );
  return startPitchedVoice(synth, filters, withDesignEffects(design, request), output);
}

import {
  AMSynth,
  DuoSynth,
  FMSynth,
  LFO,
  MembraneSynth,
  MetalSynth,
  NoiseSynth,
  Synth,
} from 'tone';
import type { InputNode } from 'tone';
import type { SynthName } from './services';
import { RELEASE_SECONDS } from './sound-output';
import type { VoiceRequest } from './sound-output';

// Vibrato depth 100 wobbles the pitch a semitone up and down.
const CENTS_AT_FULL_DEPTH = 100;
const FULL_DEPTH = 100;

type PitchedSynth = Synth | AMSynth | FMSynth | DuoSynth | MembraneSynth | MetalSynth;

/** One playing voice: its synth, and the wobble that makes its vibrato, if it has one. */
export type ToneVoice = { synth: PitchedSynth | NoiseSynth; vibrato?: LFO };

const envelope = { release: RELEASE_SECONDS };

function makePitchedSynth(name: Exclude<SynthName, 'noise'>): PitchedSynth {
  switch (name) {
    case 'am':
      return new AMSynth({ envelope });
    case 'fm':
      return new FMSynth({ envelope });
    case 'duo':
      return new DuoSynth({ voice0: { envelope }, voice1: { envelope } });
    case 'membrane':
      return new MembraneSynth({ envelope });
    case 'metal':
      return new MetalSynth({ envelope });
    default:
      return new Synth({ oscillator: { type: name }, envelope });
  }
}

// Vibrato moves the synth's detune, so it needs no extra effect node (07 §9.3).
function addVibrato(synth: PitchedSynth, request: VoiceRequest): LFO | undefined {
  if (request.vibrato === undefined) return undefined;
  const cents = (request.vibrato.depth / FULL_DEPTH) * CENTS_AT_FULL_DEPTH;
  const wobble = new LFO({ frequency: request.vibrato.rateHz, min: -cents, max: cents });
  wobble.connect(synth.detune).start(request.at);
  return wobble;
}

/** Starts one voice at its clock time, into `output`. */
export function startToneVoice(request: VoiceRequest, output: InputNode): ToneVoice {
  const { synth: name, hz, at, length, loudness } = request;
  if (name === 'noise') {
    const noise = new NoiseSynth({ envelope }).connect(output);
    noise.triggerAttackRelease(length, at, loudness);
    return { synth: noise };
  }
  const synth = makePitchedSynth(name).connect(output);
  synth.triggerAttackRelease(hz, length, at, loudness);
  return { synth, vibrato: addVibrato(synth, request) };
}

export function disposeToneVoice(voice: ToneVoice): void {
  voice.vibrato?.dispose();
  voice.synth.dispose();
}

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
import { makePanners, makeToneEffect } from './tone-effects';
import type { ToneEffect } from './tone-effects';

// Vibrato depth 100 wobbles the pitch a semitone up and down.
const CENTS_AT_FULL_DEPTH = 100;
const FULL_DEPTH = 100;

type PitchedSynth = Synth | AMSynth | FMSynth | DuoSynth | MembraneSynth | MetalSynth;

/** One playing voice: its synth, the wobble that makes its vibrato, and the effects it plays through. */
export type ToneVoice = { synth: PitchedSynth | NoiseSynth; vibrato?: LFO; effects: ToneEffect[] };

const envelope = { release: RELEASE_SECONDS };
const heldEnvelope = { sustain: 1, release: RELEASE_SECONDS };

type NoiseName = 'noise' | 'white-noise' | 'pink-noise' | 'brown-noise';

function isNoise(name: SynthName): name is NoiseName {
  return (
    name === 'noise' || name === 'white-noise' || name === 'pink-noise' || name === 'brown-noise'
  );
}

// Plain 'noise' fades at once, like a drum; the others hold until the sound's length is over.
function makeNoise(name: NoiseName): NoiseSynth {
  switch (name) {
    case 'white-noise':
      return new NoiseSynth({ noise: { type: 'white' }, envelope: heldEnvelope });
    case 'pink-noise':
      return new NoiseSynth({ noise: { type: 'pink' }, envelope: heldEnvelope });
    case 'brown-noise':
      return new NoiseSynth({ noise: { type: 'brown' }, envelope: heldEnvelope });
    default:
      return new NoiseSynth({ envelope });
  }
}

function makePitchedSynth(name: Exclude<SynthName, NoiseName>): PitchedSynth {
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

// A glide starts the note at another pitch, then slides the synth's frequency to the note's own.
function triggerPitched(synth: PitchedSynth, request: VoiceRequest): void {
  const { hz, at, length, loudness, glide } = request;
  if (glide === undefined) {
    synth.triggerAttackRelease(hz, length, at, loudness);
    return;
  }
  synth.triggerAttackRelease(glide.fromHz, length, at, loudness);
  synth.frequency.exponentialRampToValueAtTime(hz, at + glide.seconds);
}

/** Starts one voice at its clock time, through its effects in order and then its pan, into `output`. */
export function startToneVoice(request: VoiceRequest, output: InputNode): ToneVoice {
  const { synth: name, at, length, loudness } = request;
  const effects = [
    ...(request.effects ?? []).map((effect) => makeToneEffect(effect, at)),
    ...makePanners(request.pan),
  ];
  if (isNoise(name)) {
    const noise = makeNoise(name).chain(...effects, output);
    noise.triggerAttackRelease(length, at, loudness);
    return { synth: noise, effects };
  }
  const synth = makePitchedSynth(name).chain(...effects, output);
  triggerPitched(synth, request);
  return { synth, vibrato: addVibrato(synth, request), effects };
}

export function disposeToneVoice(voice: ToneVoice): void {
  voice.vibrato?.dispose();
  voice.synth.dispose();
  for (const effect of voice.effects) effect.dispose();
}

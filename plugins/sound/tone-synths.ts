import { AMSynth, DuoSynth, FMSynth, LFO, NoiseSynth, Synth } from 'tone';
import type { InputNode, ToneAudioNode } from 'tone';
import type { SynthName } from './services';
import { RELEASE_SECONDS, releaseSecondsOf } from './sound-output';
import type { VoiceRequest } from './sound-output';
import { FULL_AMOUNT, makeVoiceEffects } from './tone-effects';
import { makeFader } from './tone-voice';
import type { ToneVoice } from './tone-voice';

// Vibrato depth 100 wobbles the pitch a semitone up and down.
const CENTS_AT_FULL_DEPTH = 100;

/** A Tone synth that plays a pitch. */
export type PitchedSynth = Synth | AMSynth | FMSynth | DuoSynth;

// The settings for each synth. Every release is at most
// RELEASE_SECONDS, so a voice is silent by then.
const SIMPLE_ENVELOPE = { attack: 0.03, decay: 0.001, sustain: 1, release: 0.03 };
const RICH_ENVELOPE = { attack: 0.01, decay: 0.01, sustain: 1, release: 0.5 };
const MODULATION = { type: 'square' } as const;
const MODULATION_ENVELOPE = { attack: 0.5, decay: 0.001, sustain: 1, release: 0.5 };
// A thread's next note plays on a synth whose modulation is already full, so it never swells
// in again: a new voice that follows on starts its modulation full.
const FOLLOW_ON_MODULATION_ENVELOPE = { ...MODULATION_ENVELOPE, attack: 0.001 };
const DUO_ENVELOPE = { attack: 0.01, decay: 0.001, sustain: 1, release: 0.5 };
// Duo voices and the AM carrier are not pure sines: small speakers can't play a
// low pure sine, so these are triangle waves, whose overtones they can.
const OVERTONES = { type: 'triangle' } as const;
const DUO_VOICE = {
  volume: -10,
  oscillator: OVERTONES,
  envelope: DUO_ENVELOPE,
  filterEnvelope: DUO_ENVELOPE,
} as const;
// Noise fades out quickly; Tone's default 1 s fade would smear the rhythm.
const NOISE_ENVELOPE = { attack: 0.005, decay: 0.1, sustain: 1, release: 0.2 };

type NoiseName = 'white-noise' | 'pink-noise' | 'brown-noise';

function isNoise(name: SynthName): name is NoiseName {
  return name === 'white-noise' || name === 'pink-noise' || name === 'brown-noise';
}

// Noise holds until the sound's length is over.
function makeNoise(name: NoiseName): NoiseSynth {
  switch (name) {
    case 'white-noise':
      return new NoiseSynth({ noise: { type: 'white' }, envelope: NOISE_ENVELOPE });
    case 'pink-noise':
      return new NoiseSynth({ noise: { type: 'pink' }, envelope: NOISE_ENVELOPE });
    case 'brown-noise':
      return new NoiseSynth({ noise: { type: 'brown' }, envelope: NOISE_ENVELOPE });
  }
}

function makePitchedSynth(
  name: Exclude<SynthName, NoiseName>,
  isFollowingOn: boolean,
): PitchedSynth {
  const modulationEnvelope = isFollowingOn ? FOLLOW_ON_MODULATION_ENVELOPE : MODULATION_ENVELOPE;
  const modulated = { envelope: RICH_ENVELOPE, modulation: MODULATION, modulationEnvelope };
  switch (name) {
    // The electronic synth is Tone's AM synth with Tone's own settings.
    case 'electronic':
      return new AMSynth();
    case 'am':
      return new AMSynth({
        ...modulated,
        oscillator: OVERTONES,
        harmonicity: 1,
      });
    case 'fm':
      return new FMSynth({
        ...modulated,
        harmonicity: 1,
        modulationIndex: 10,
      });
    case 'duo':
      return new DuoSynth({
        vibratoAmount: 0.5,
        vibratoRate: 5,
        harmonicity: 1.5,
        voice0: DUO_VOICE,
        voice1: DUO_VOICE,
      });
    default:
      return new Synth({ oscillator: { type: name }, envelope: SIMPLE_ENVELOPE });
  }
}

// Vibrato moves the synth's detune, so it needs no extra effect node.
function addVibrato(synth: PitchedSynth, request: VoiceRequest): LFO | undefined {
  if (request.vibrato === undefined) return undefined;
  const cents = (request.vibrato.depth / FULL_AMOUNT) * CENTS_AT_FULL_DEPTH;
  const wobble = new LFO({ frequency: request.vibrato.rateHz, min: -cents, max: cents });
  wobble.connect(synth.detune).start(request.at);
  return wobble;
}

// A glide starts the note at another pitch, then slides the synth's frequency to the note's own.
function triggerPitched(synth: PitchedSynth, request: VoiceRequest): void {
  const { hz, at, length, glide } = request;
  if (glide === undefined) {
    synth.triggerAttackRelease(hz, length, at);
    return;
  }
  synth.triggerAttackRelease(glide.fromHz, length, at);
  synth.frequency.exponentialRampToValueAtTime(hz, at + glide.seconds);
}

// Partials replace the wave's own harmonics, on every oscillator that sounds the note.
function setPartials(synth: PitchedSynth, partials: number[] | undefined): void {
  if (partials === undefined || partials.length === 0) return;
  if (synth instanceof DuoSynth) {
    synth.voice0.oscillator.partials = partials;
    synth.voice1.oscillator.partials = partials;
    return;
  }
  synth.oscillator.partials = partials;
}

/** Plays a pitched synth at its clock time, through `between` (like filters), its effects and pan, then its fader, into `output`. */
export function startPitchedVoice(
  synth: PitchedSynth,
  between: ToneAudioNode[],
  request: VoiceRequest,
  output: InputNode,
): ToneVoice {
  setPartials(synth, request.partials);
  const effects = makeVoiceEffects(request);
  // The loudness is the fader's level. As a velocity it would also soften the AM and FM
  // modulators and change their sound (measured).
  const fader = makeFader(request, request.loudness, output);
  synth.chain(...between, ...effects, fader);
  triggerPitched(synth, request);
  const vibrato = addVibrato(synth, request);
  const parts = vibrato === undefined ? [synth] : [synth, vibrato];
  const silentAt = request.at + request.length + releaseSecondsOf(request.sound);
  return {
    parts: [...parts, ...between, ...effects, fader],
    fader,
    silentAt,
    bend: (hz, seconds, at) => {
      synth.frequency.exponentialRampTo(hz, seconds, at);
    },
  };
}

/** Starts one synth voice at its clock time, through its effects and pan, then its fader, into `output`. */
export function startSynthVoice(
  name: SynthName,
  request: VoiceRequest,
  output: InputNode,
): ToneVoice {
  if (!isNoise(name)) {
    const synth = makePitchedSynth(name, request.isFollowingOn === true);
    return startPitchedVoice(synth, [], request, output);
  }
  const { at, length } = request;
  const effects = makeVoiceEffects(request);
  const fader = makeFader(request, request.loudness, output);
  const noise = makeNoise(name).chain(...effects, fader);
  noise.triggerAttackRelease(length, at);
  return { parts: [noise, ...effects, fader], fader, silentAt: at + length + RELEASE_SECONDS };
}

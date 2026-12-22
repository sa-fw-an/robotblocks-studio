import { ToneBufferSource, Vibrato } from 'tone';
import type { InputNode, ToneAudioBuffer } from 'tone';
import { silentStart } from './recordings';
import type { VoiceRequest } from './sound-output';
import { FULL_AMOUNT, makeVoiceEffects } from './tone-effects';
import { makeFader } from './tone-voice';
import type { ToneVoice } from './tone-voice';

// A recorded note fades out over 0.1 s when it ends, on an exponential curve: quick at first,
// then a soft tail, as Tone's Sampler fades.
const SAMPLE_RELEASE_SECONDS = 0.1;
// A 3 ms fade in, so a recording that starts mid-wave doesn't click.
const SAMPLE_ATTACK_SECONDS = 0.003;

/** The recording without the silence at its start, so a note sounds exactly when it is booked. */
export function trimSilentStart(recording: ToneAudioBuffer): ToneAudioBuffer {
  const channels = Array.from({ length: recording.numberOfChannels }, (_slot, channel) =>
    recording.getChannelData(channel),
  );
  const silentSamples = silentStart(channels);
  // Safari doesn't skip the silence an MP3 encoder adds, so its notes would start up to 40 ms late.
  if (silentSamples === 0) return recording;
  return recording.slice(silentSamples / recording.sampleRate);
}

// A recording has no pitch knob to wobble, so vibrato is Tone's Vibrato effect.
function makeVibrato(request: VoiceRequest): Vibrato[] {
  if (request.vibrato === undefined) return [];
  return [new Vibrato(request.vibrato.rateHz, request.vibrato.depth / FULL_AMOUNT)];
}

// Playing a recording faster raises its pitch: twice as fast is one octave up.
function setPitch(source: ToneBufferSource, request: VoiceRequest, recordedHz: number): void {
  const { hz, at, glide } = request;
  if (glide === undefined) {
    source.playbackRate.setValueAtTime(hz / recordedHz, at);
    return;
  }
  source.playbackRate.setValueAtTime(glide.fromHz / recordedHz, at);
  source.playbackRate.exponentialRampToValueAtTime(hz / recordedHz, at + glide.seconds);
}

/** Starts one voice that plays a loaded recording, through its vibrato, effects and pan, into `output`. */
export function startSampleVoice(
  request: VoiceRequest,
  buffer: ToneAudioBuffer,
  output: InputNode,
): ToneVoice {
  const { sound, at, length, loudness } = request;
  const source = new ToneBufferSource({
    url: buffer,
    fadeIn: SAMPLE_ATTACK_SECONDS,
    fadeOut: SAMPLE_RELEASE_SECONDS,
    curve: 'exponential',
  });
  const effects = [...makeVibrato(request), ...makeVoiceEffects(request)];
  const fader = makeFader(request, loudness, output);
  source.chain(...effects, fader);
  const parts = [source, ...effects, fader];
  source.start(at);
  // An unpitched recording, like a drum, plays to its end however short the note is.
  if (sound.kind !== 'sample') return { parts, fader, silentAt: at + buffer.duration };
  setPitch(source, request, sound.recordedHz);
  source.stop(at + length);
  const { recordedHz } = sound;
  return {
    parts,
    fader,
    silentAt: at + length + SAMPLE_RELEASE_SECONDS,
    bend: (hz, seconds, bendAt) => {
      source.playbackRate.exponentialRampTo(hz / recordedHz, seconds, bendAt);
    },
  };
}

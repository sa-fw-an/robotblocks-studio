import { Gain } from 'tone';
import type { InputNode, ToneAudioNode } from 'tone';
import type { VoiceRequest } from './sound-output';

/** One playing voice: every Tone part it made, the gain it ends in, and the clock time it is silent by. */
export type ToneVoice = {
  parts: ToneAudioNode[];
  fader: Gain;
  silentAt: number;
  // Slides its pitch over `seconds` from clock time `at`. A voice with no pitch has none.
  bend?: (hz: number, seconds: number, at: number) => void;
};

export function disposeToneVoice(voice: ToneVoice): void {
  for (const part of voice.parts) part.dispose();
}

/** The gain a voice ends in, starting at `startGain`. Inside a crescendo it ramps over the voice's length, so the voice reaches `endLoudness`. */
export function makeFader(request: VoiceRequest, startGain: number, output: InputNode): Gain {
  const fader = new Gain(startGain).connect(output);
  const { at, length, loudness, endLoudness } = request;
  // A silent voice stays silent: there is no loudness to scale from.
  if (endLoudness === undefined || loudness === 0) return fader;
  fader.gain.setValueAtTime(startGain, at);
  fader.gain.linearRampToValueAtTime((startGain * endLoudness) / loudness, at + length);
  return fader;
}

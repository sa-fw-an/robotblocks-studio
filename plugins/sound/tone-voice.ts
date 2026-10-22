import type { Gain, ToneAudioNode } from 'tone';

/** One playing voice: every Tone part it made, the gain it ends in, and the clock time it is silent by. */
export type ToneVoice = { parts: ToneAudioNode[]; fader: Gain; silentAt: number };

export function disposeToneVoice(voice: ToneVoice): void {
  for (const part of voice.parts) part.dispose();
}

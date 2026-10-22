import type { Clock } from '@rbs/plugin-api';
import type { SoundEffect, SynthName } from './services';

// After its length, every voice fades out over this, so a note never ends with a click.
export const RELEASE_SECONDS = 0.2;

/** One sound for the audio device to play. Times are clock times; `loudness` is 0 to 1. */
export type VoiceRequest = {
  synth: SynthName;
  hz: number;
  at: number;
  length: number;
  loudness: number;
  vibrato?: { depth: number; rateHz: number };
  effects?: SoundEffect[];
  glide?: { fromHz: number; seconds: number };
  pan?: number;
};

// The audio device is also the clock (07 §3.1). Tests use a recorded fake, never real audio.
export type SoundOutput = Clock & {
  startVoice(voice: VoiceRequest): number;
  // Fades the voice out quickly from `at`, for voice stealing (07 §12.1).
  stopVoice(voice: number, at: number): void;
  setMasterVolume(loudness: number, at: number): void;
  // Fades everything out now, then cuts every voice. Resolves once it is quiet (07 §12.3).
  silence(fadeSeconds: number): Promise<void>;
  isUnlocked(): boolean;
  // Called whenever sound turns on, or the system stops it, as for a phone call (07 §11).
  onUnlockChange(listener: () => void): void;
  // Lets go of the audio nodes and the unlock listeners when the plugin is switched off.
  dispose(): void;
};

import type { Clock } from '@rbs/plugin-api';
import type { SoundEffect, SynthDesign, SynthName } from './services';

// After its length, a voice fades out within this, so a note never ends with a click. It is the
// longest fade any sound has: v3's AM, FM and duo synths fade out over 0.5 s.
export const RELEASE_SECONDS = 0.5;

/** What a voice plays: a synth, or a recording that is already loaded (07 §9.1). */
export type VoiceSound =
  | { kind: 'synth'; synth: SynthName }
  | { kind: 'designed-synth'; design: SynthDesign }
  // A recording made at `recordedHz`, shifted to the voice's `hz`. It fades out when the length ends.
  | { kind: 'sample'; url: string; recordedHz: number }
  // A recording played as it is, to its end, whatever the voice's `hz` and length.
  | { kind: 'unpitched-sample'; url: string };

/** One sound for the audio device to play. Times are clock times; `loudness` is 0 to 1. */
export type VoiceRequest = {
  // The booking's channel, so each thread's sound can be shown on its own (11 §6.1).
  channel: string;
  sound: VoiceSound;
  hz: number;
  at: number;
  length: number;
  loudness: number;
  // The loudness it reaches by the end of its length, inside a crescendo.
  endLoudness?: number;
  vibrato?: { depth: number; rateHz: number };
  effects?: SoundEffect[];
  glide?: { fromHz: number; seconds: number };
  // The thread's last note on this synth was still fading out, so this one carries straight on
  // from it, as v3's one synth per thread does when it plays its next note.
  isFollowingOn?: boolean;
  pan?: number;
};

// The audio device is also the clock (07 §3.1). Tests use a recorded fake, never real audio.
export type SoundOutput = Clock & {
  // Fetches and decodes a recording, so voices can play it, and resolves to its length in seconds.
  // Fails if the file can't be had.
  loadSample(url: string): Promise<number>;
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

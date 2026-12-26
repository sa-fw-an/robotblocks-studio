import type { Clock, ThreadId } from '@rbs/plugin-api';
import type { SoundEffect, SynthDesign, SynthName } from './services';

// After its length, a voice fades out within this, so a note never ends with a click. It is the
// longest fade a ready-made sound has: the AM, FM and duo synths fade out over 0.5 s.
export const RELEASE_SECONDS = 0.5;

/** What a voice plays: a synth, or a recording that is already loaded. */
export type VoiceSound =
  | { kind: 'synth'; synth: SynthName }
  | { kind: 'designed-synth'; design: SynthDesign }
  // A recording made at `recordedHz`, shifted to the voice's `hz`. It fades out when the length ends.
  | { kind: 'sample'; url: string; recordedHz: number }
  // A recording played as it is, to its end, whatever the voice's `hz` and length.
  | { kind: 'unpitched-sample'; url: string };

/** How long a sound may still be heard after its length. Only a designed synth can fade for longer than the ready-made ones. */
export function releaseSecondsOf(sound: VoiceSound): number {
  if (sound.kind !== 'designed-synth') return RELEASE_SECONDS;
  return Math.max(RELEASE_SECONDS, sound.design.envelope.release);
}

/** One sound for the audio device to play. Times are clock times; `loudness` is 0 to 1. */
export type VoiceRequest = {
  // The booking's channel, so each thread's sound can be shown on its own.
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
  partials?: number[];
  glide?: { fromHz: number; seconds: number };
  // The thread's last note on this synth was still fading out, so this one carries straight on
  // from it, as one synth per thread does when it plays its next note.
  isFollowingOn?: boolean;
  pan?: number;
  // How loud its whole thread plays, 0 to 1. 1 when left out.
  mix?: number;
};

// The audio device is also the clock. Tests use a recorded fake, never real audio.
export type SoundOutput = Clock & {
  // Fetches and decodes a recording, so voices can play it, and resolves to its length in seconds.
  // Fails if the file can't be had.
  loadSample(url: string): Promise<number>;
  startVoice(voice: VoiceRequest): number;
  // Slides the voice's pitch to `hz` quickly from `at`. A voice with no pitch stays as it is.
  bendVoice(voice: number, hz: number, at: number): void;
  // Fades the voice out quickly from `at`, for voice stealing.
  stopVoice(voice: number, at: number): void;
  setMasterVolume(loudness: number, at: number): void;
  // Slides every thread's mix, 0 to 1, quickly from now, the voices sounding in it included.
  moveMixes(mixOf: (thread: ThreadId) => number): void;
  // Fades everything out now, then cuts every voice. Resolves once it is quiet.
  silence(fadeSeconds: number): Promise<void>;
  isUnlocked(): boolean;
  // Called whenever sound turns on, or the system stops it, as for a phone call.
  onUnlockChange(listener: () => void): void;
  // Lets go of the audio nodes and the unlock listeners when the plugin is switched off.
  dispose(): void;
};

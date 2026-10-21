import type { Clock } from '@rbs/plugin-api';

// The audio device is also the clock (07 §3.1). Tests use a recorded fake, never real audio.
export type SoundOutput = Clock & {
  startVoice(hz: number, at: number, length: number): number;
  stopVoice(voice: number, at: number): void;
  silence(): void;
};

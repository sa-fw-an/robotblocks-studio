import { useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import type { Press } from './recording';

// The sound service books a whole note at once, so a press plays a short preview; recording times the real press.
const PREVIEW_SECONDS = 0.5;
const PREVIEW_VOLUME = 60;
const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'music-keyboard';
// Equal temperament from A4 = 440 Hz, which is 57 semitones above C0.
const HZ_OF_A4 = 440;
const SEMITONES_FROM_C0_TO_A4 = 57;

/** Plays a key at once, as a preview outside any run. */
export function playKey(api: PluginApi, semitone: number): void {
  api.services.get<SoundService>('sound').playNow({
    channel: PREVIEW_CHANNEL,
    instrument: PREVIEW_INSTRUMENT,
    hz: HZ_OF_A4 * 2 ** ((semitone - SEMITONES_FROM_C0_TO_A4) / 12),
    length: PREVIEW_SECONDS,
    volume: PREVIEW_VOLUME,
  });
}

/** The keys held now and every finished press. A key press plays and starts timing; letting go records it. */
export function useRecorder(api: PluginApi, hearChange: (hasPresses: boolean) => void) {
  const [presses, setPresses] = useState<Press[]>([]);
  const [heldKeys, setHeldKeys] = useState<number[]>([]);
  const startTimes = useRef(new Map<number, number>());
  return {
    presses,
    heldKeys,
    pressKey: (semitone: number) => {
      if (startTimes.current.has(semitone)) return;
      startTimes.current.set(semitone, performance.now());
      setHeldKeys((held) => [...held, semitone]);
      playKey(api, semitone);
    },
    releaseKey: (semitone: number) => {
      const start = startTimes.current.get(semitone);
      if (start === undefined) return;
      startTimes.current.delete(semitone);
      setHeldKeys((held) => held.filter((key) => key !== semitone));
      const press = { semitone, start, end: performance.now() };
      // Several keys of a chord can be let go before the next screen update, so each adds to the newest list.
      setPresses((recorded) => [...recorded, press]);
      hearChange(true);
    },
    clear: () => {
      setPresses([]);
      hearChange(false);
    },
  };
}

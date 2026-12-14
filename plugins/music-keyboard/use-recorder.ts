import { useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicPitchesService } from '../music/services';
import type { SoundService } from '../sound/services';
import type { Press } from './recording';
import { keyId } from './tool-keys';
import type { ToolKey } from './tool-keys';

// The sound service books a whole note at once, so a press plays a short preview; recording times the real press.
const PREVIEW_SECONDS = 0.5;
const PREVIEW_VOLUME = 60;
// Without a set-instrument in the tool block's mouth, the keys play music's default instrument.
const DEFAULT_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'music-keyboard';

/** Plays a key at once for this many seconds on the instrument, or the default one, as a preview outside any run: a drum key hits its drum. */
export function playKey(
  api: PluginApi,
  key: ToolKey,
  seconds: number,
  instrument: string | undefined,
): void {
  const sound = api.services.get<SoundService>('sound');
  const preview = { channel: PREVIEW_CHANNEL, length: seconds, volume: PREVIEW_VOLUME };
  if (key.kind === 'drum') {
    sound.hitNow({ ...preview, instrument: `drums.${key.drum}` });
    return;
  }
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  const hz = key.kind === 'hertz' ? key.hertz : pitches.hertzOfSemitones(key.semitone);
  sound.playNow({ ...preview, instrument: instrument ?? DEFAULT_INSTRUMENT, hz });
}

/** The keys held now and every finished press. A key press plays and starts timing; letting go records it. */
export function useRecorder(
  api: PluginApi,
  instrument: string | undefined,
  hearRecord: () => void,
) {
  const [presses, setPresses] = useState<Press[]>([]);
  const [heldKeys, setHeldKeys] = useState<ToolKey[]>([]);
  // When each held key was pressed, by its id.
  const startTimes = useRef(new Map<string, number>());
  return {
    presses,
    heldKeys,
    pressKey: (key: ToolKey) => {
      if (startTimes.current.has(keyId(key))) return;
      startTimes.current.set(keyId(key), performance.now());
      setHeldKeys((held) => [...held, key]);
      playKey(api, key, PREVIEW_SECONDS, instrument);
    },
    releaseKey: (key: ToolKey) => {
      const start = startTimes.current.get(keyId(key));
      if (start === undefined) return;
      startTimes.current.delete(keyId(key));
      setHeldKeys((held) => held.filter((heldKey) => keyId(heldKey) !== keyId(key)));
      const press = { key, start, end: performance.now() };
      // Several keys of a chord can be let go before the next screen update, so each adds to the newest list.
      setPresses((recorded) => [...recorded, press]);
      hearRecord();
    },
    forget: () => {
      setPresses([]);
    },
  };
}

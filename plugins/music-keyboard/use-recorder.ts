import { useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { holdKey, letGoOfKey } from './key-sounds';
import type { Press } from './recording';
import { keyId } from './tool-keys';
import type { ToolKey } from './tool-keys';

/** The keys held now and every finished press. A key press starts its sound and its timing; letting go ends the sound and records it. */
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
      holdKey(api, key, instrument);
    },
    releaseKey: (key: ToolKey) => {
      const start = startTimes.current.get(keyId(key));
      if (start === undefined) return;
      startTimes.current.delete(keyId(key));
      letGoOfKey(api, key);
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

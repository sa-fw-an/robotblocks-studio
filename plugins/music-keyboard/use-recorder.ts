import { useEffect, useRef, useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { holdKey, letGoOfKey } from './key-sounds';
import type { Press } from './recording';
import { keyId } from './tool-keys';
import type { ToolKey } from './tool-keys';

/** A key held down now, and when it was pressed. */
type HeldKey = { key: ToolKey; start: number };
type HeldKeys = { current: Map<string, HeldKey> };

// A key let go while the page has no focus sends no key up, so every held key is let go then.
// Closing the tool lets go of their sounds too.
function useLetGoWhenAway(api: PluginApi, held: HeldKeys, releaseKey: (key: ToolKey) => void) {
  // The page listeners are added once, so they call the newest `releaseKey` through a ref.
  const latestRelease = useRef(releaseKey);
  latestRelease.current = releaseKey;
  useEffect(() => {
    const letGo = () => {
      for (const { key } of [...held.current.values()]) latestRelease.current(key);
    };
    const letGoWhenHidden = () => {
      if (document.visibilityState === 'hidden') letGo();
    };
    window.addEventListener('blur', letGo);
    document.addEventListener('visibilitychange', letGoWhenHidden);
    return () => {
      window.removeEventListener('blur', letGo);
      document.removeEventListener('visibilitychange', letGoWhenHidden);
      for (const { key } of held.current.values()) letGoOfKey(api, key);
    };
  }, []);
}

/** The keys held now and every finished press. A key press starts its sound and its timing; letting go ends the sound and records it. */
export function useRecorder(
  api: PluginApi,
  instrument: string | undefined,
  hearRecord: () => void,
) {
  const [presses, setPresses] = useState<Press[]>([]);
  const [heldKeys, setHeldKeys] = useState<ToolKey[]>([]);
  // Each key held now, by its id.
  const held = useRef(new Map<string, HeldKey>());
  const releaseKey = (key: ToolKey) => {
    const start = held.current.get(keyId(key))?.start;
    if (start === undefined) return;
    held.current.delete(keyId(key));
    letGoOfKey(api, key);
    setHeldKeys((keys) => keys.filter((heldKey) => keyId(heldKey) !== keyId(key)));
    const press = { key, start, end: performance.now() };
    // Several keys of a chord can be let go before the next screen update, so each adds to the newest list.
    setPresses((recorded) => [...recorded, press]);
    hearRecord();
  };
  useLetGoWhenAway(api, held, releaseKey);
  return {
    presses,
    heldKeys,
    pressKey: (key: ToolKey) => {
      if (held.current.has(keyId(key))) return;
      held.current.set(keyId(key), { key, start: performance.now() });
      setHeldKeys((keys) => [...keys, key]);
      holdKey(api, key, instrument);
    },
    releaseKey,
    forget: () => {
      setPresses([]);
    },
  };
}

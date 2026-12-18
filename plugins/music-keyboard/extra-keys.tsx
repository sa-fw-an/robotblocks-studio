import type { PointerEvent, ReactNode } from 'react';
import type { MusicKeyService } from '../music/services';
import { keyId, keyText } from './tool-keys';
import type { ToolKey } from './tool-keys';
import type { KeyHands } from './use-midi';

type ExtraKeysProps = KeyHands & {
  keys: readonly ToolKey[];
  heldKeys: readonly ToolKey[];
  label: string;
  hertzWords: string;
  musicKey: MusicKeyService;
};

/** The tool block's hertz and drum keys, after the piano keys. Pressing plays one and holds it for recording. */
export function ExtraKeys(props: ExtraKeysProps): ReactNode {
  const { keys, heldKeys } = props;
  if (keys.length === 0) return null;
  const heldIds = new Set(heldKeys.map(keyId));
  return (
    <div role="group" aria-label={props.label} className="music-keyboard-extra">
      {keys.map((key) => (
        <button
          key={keyId(key)}
          type="button"
          aria-pressed={heldIds.has(keyId(key))}
          className="music-keyboard-key"
          onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            props.pressKey(key);
          }}
          onPointerUp={() => {
            props.releaseKey(key);
          }}
          onPointerCancel={() => {
            props.releaseKey(key);
          }}
        >
          {keyText(key, props.hertzWords, props.musicKey)}
        </button>
      ))}
    </div>
  );
}

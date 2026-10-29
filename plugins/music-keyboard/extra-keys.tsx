import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import { keyId, keyText } from './tool-keys';
import type { ToolKey } from './tool-keys';
import type { KeyHands } from './use-midi';

const ROW_STYLE: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 8 };
// As tall as a black key, so they are easy to press too (09 §8.1).
const KEY_HEIGHT = 100;
const KEY_MIN_WIDTH = 64;

type ExtraKeysProps = KeyHands & {
  keys: readonly ToolKey[];
  heldKeys: readonly ToolKey[];
  label: string;
  hertzWords: string;
};

function keyStyle(isHeld: boolean): CSSProperties {
  return {
    minWidth: KEY_MIN_WIDTH,
    height: KEY_HEIGHT,
    background: isHeld ? 'var(--ui-accent)' : 'var(--ui-panel)',
    borderRadius: 'var(--rbs-radius-control)',
    touchAction: 'none',
  };
}

/** The tool block's hertz and drum keys, after the piano keys, as in v3. Pressing plays one and holds it for recording. */
export function ExtraKeys(props: ExtraKeysProps): ReactNode {
  const { keys, heldKeys } = props;
  if (keys.length === 0) return null;
  const heldIds = new Set(heldKeys.map(keyId));
  return (
    <div role="group" aria-label={props.label} style={ROW_STYLE}>
      {keys.map((key) => (
        <button
          key={keyId(key)}
          type="button"
          aria-pressed={heldIds.has(keyId(key))}
          style={keyStyle(heldIds.has(keyId(key)))}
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
          {keyText(key, props.hertzWords)}
        </button>
      ))}
    </div>
  );
}

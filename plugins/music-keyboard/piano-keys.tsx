import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import type { MusicKeyService } from '../music/services';
import type { PianoKey } from './key-layout';

// Even black keys are full touch targets (09 §8.1); the keys scroll sideways on a narrow screen.
const WHITE_WIDTH = 64;
const WHITE_HEIGHT = 160;
const BLACK_WIDTH = 44;
const BLACK_HEIGHT = 100;

type KeysProps = {
  keys: readonly PianoKey[];
  heldKeys: readonly number[];
  label: string;
  musicKey: MusicKeyService;
  pressKey: (semitone: number) => void;
  releaseKey: (semitone: number) => void;
};

function widthOf(key: PianoKey): number {
  return key.isBlack ? BLACK_WIDTH : WHITE_WIDTH;
}

// A held key takes the accent colour; white keys are the panel and black keys the text colour, so both themes work.
function keyStyle(key: PianoKey, isHeld: boolean, left: number): CSSProperties {
  const color = key.isBlack ? 'var(--ui-text)' : 'var(--ui-panel)';
  return {
    position: 'absolute',
    insetInlineStart: left,
    top: 0,
    width: widthOf(key),
    height: key.isBlack ? BLACK_HEIGHT : WHITE_HEIGHT,
    zIndex: key.isBlack ? 1 : 0,
    padding: 0,
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'center',
    background: isHeld ? 'var(--ui-accent)' : color,
    borderRadius: '0 0 var(--rbs-radius-control) var(--rbs-radius-control)',
    fontSize: 12,
    touchAction: 'none',
  };
}

// Each black key sits over the line after the white key before it. A black key with no white key just before it,
// which only a tool block's own keys make, takes a place of its own.
function placeKeys(keys: readonly PianoKey[]): { key: PianoKey; left: number }[] {
  let nextLeft = 0;
  return keys.map((key, index) => {
    const isAfterWhite = keys[index - 1]?.isBlack === false;
    if (key.isBlack && isAfterWhite) return { key, left: nextLeft - BLACK_WIDTH / 2 };
    const left = nextLeft;
    nextLeft += widthOf(key);
    return { key, left };
  });
}

/** The piano keys shown. Pressing plays a key and holds it until it is let go, for recording. */
export function PianoKeys(props: KeysProps): ReactNode {
  const { keys, heldKeys, musicKey, pressKey, releaseKey } = props;
  if (keys.length === 0) return null;
  const placed = placeKeys(keys);
  const width = Math.max(...placed.map(({ key, left }) => left + widthOf(key)));
  const letGo = (semitone: number) => () => {
    releaseKey(semitone);
  };
  return (
    <div role="group" aria-label={props.label} style={{ overflowX: 'auto', paddingBlockEnd: 4 }}>
      <div style={{ position: 'relative', width, height: WHITE_HEIGHT }}>
        {placed.map(({ key, left }) => (
          <button
            key={key.semitone}
            type="button"
            aria-label={musicKey.pitchWordsInProjectKey(key.semitone)}
            aria-pressed={heldKeys.includes(key.semitone)}
            style={keyStyle(key, heldKeys.includes(key.semitone), left)}
            onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              pressKey(key.semitone);
            }}
            onPointerUp={letGo(key.semitone)}
            onPointerCancel={letGo(key.semitone)}
          >
            {key.isBlack ? '' : musicKey.pitchWordsInProjectKey(key.semitone).split(' ')[0]}
          </button>
        ))}
      </div>
    </div>
  );
}

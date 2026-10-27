import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import { keyWords, listKeys } from './key-layout';
import type { PianoKey } from './key-layout';
import type { KeyHands } from './use-midi';

// Even black keys are full touch targets (09 §8.1); the keys scroll sideways on a narrow screen.
const WHITE_WIDTH = 64;
const WHITE_HEIGHT = 160;
const BLACK_WIDTH = 44;
const BLACK_HEIGHT = 100;

type KeysProps = KeyHands & { octave: number; heldKeys: readonly number[]; label: string };

// A held key takes the accent colour; white keys are the panel and black keys the text colour, so both themes work.
function keyStyle(key: PianoKey, isHeld: boolean, left: number): CSSProperties {
  const color = key.isBlack ? 'var(--ui-text)' : 'var(--ui-panel)';
  return {
    position: 'absolute',
    insetInlineStart: left,
    top: 0,
    width: key.isBlack ? BLACK_WIDTH : WHITE_WIDTH,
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

// Each black key sits over the line between the two white keys around it.
function placeKeys(keys: readonly PianoKey[]): { key: PianoKey; left: number }[] {
  let whitesBefore = 0;
  return keys.map((key) => {
    const left = key.isBlack
      ? whitesBefore * WHITE_WIDTH - BLACK_WIDTH / 2
      : whitesBefore * WHITE_WIDTH;
    if (!key.isBlack) whitesBefore += 1;
    return { key, left };
  });
}

/** Two octaves of piano keys. Pressing plays a key and holds it until it is let go, for recording. */
export function PianoKeys({ octave, heldKeys, label, pressKey, releaseKey }: KeysProps): ReactNode {
  const placed = placeKeys(listKeys(octave));
  const whiteCount = placed.filter(({ key }) => !key.isBlack).length;
  const letGo = (semitone: number) => () => {
    releaseKey(semitone);
  };
  return (
    <div role="group" aria-label={label} style={{ overflowX: 'auto', paddingBlockEnd: 4 }}>
      <div style={{ position: 'relative', width: whiteCount * WHITE_WIDTH, height: WHITE_HEIGHT }}>
        {placed.map(({ key, left }) => (
          <button
            key={key.semitone}
            type="button"
            aria-label={keyWords(key.semitone)}
            aria-pressed={heldKeys.includes(key.semitone)}
            style={keyStyle(key, heldKeys.includes(key.semitone), left)}
            onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              pressKey(key.semitone);
            }}
            onPointerUp={letGo(key.semitone)}
            onPointerCancel={letGo(key.semitone)}
          >
            {key.isBlack ? '' : keyWords(key.semitone).split(' ')[0]}
          </button>
        ))}
      </div>
    </div>
  );
}

import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import type { MusicKeyService } from '../music/services';
import type { PianoKey } from './key-layout';

// Widths in white keys: a black key is a little over two thirds of one, like on a piano. music-keyboard.css uses
// the same share to keep a black key a full touch target on a phone.
const BLACK_WIDTH = 0.66;
const PERCENT = 100;

type KeysProps = {
  keys: readonly PianoKey[];
  heldKeys: readonly number[];
  label: string;
  musicKey: MusicKeyService;
  pressKey: (semitone: number) => void;
  releaseKey: (semitone: number) => void;
};

type PlacedKey = { key: PianoKey; left: number; width: number };

// Each black key sits over the line after the white key before it. A black key with no white key just before it,
// which only a tool block's own keys make, takes a place of its own.
function placeKeys(keys: readonly PianoKey[]): { placed: PlacedKey[]; total: number } {
  let nextLeft = 0;
  const placed = keys.map((key, index) => {
    const width = key.isBlack ? BLACK_WIDTH : 1;
    const isAfterWhite = keys[index - 1]?.isBlack === false;
    if (key.isBlack && isAfterWhite) return { key, left: nextLeft - width / 2, width };
    const left = nextLeft;
    nextLeft += width;
    return { key, left, width };
  });
  return { placed, total: nextLeft };
}

// Places are shares of the whole row, so the keys stretch with the window.
function keyPlace({ left, width }: PlacedKey, total: number): CSSProperties {
  return {
    insetInlineStart: `${String((left / total) * PERCENT)}%`,
    width: `${String((width / total) * PERCENT)}%`,
  };
}

// The CSS sets how narrow the row may get from the number of white keys in it.
function rowStyle(
  widthInWhiteKeys: number,
): CSSProperties & Record<'--music-keyboard-white-keys', string> {
  return { '--music-keyboard-white-keys': String(widthInWhiteKeys) };
}

/** The piano keys shown. Pressing plays a key and holds it until it is let go, for recording. */
export function PianoKeys(props: KeysProps): ReactNode {
  const { keys, heldKeys, musicKey, pressKey, releaseKey } = props;
  if (keys.length === 0) return null;
  const { placed, total } = placeKeys(keys);
  const letGo = (semitone: number) => () => {
    releaseKey(semitone);
  };
  return (
    <div role="group" aria-label={props.label} className="music-keyboard-piano">
      <div className="music-keyboard-row" style={rowStyle(total)}>
        {placed.map((place) => (
          <button
            key={place.key.semitone}
            type="button"
            className="music-keyboard-key"
            data-black={place.key.isBlack || undefined}
            aria-label={musicKey.pitchWordsInProjectKey(place.key.semitone)}
            aria-pressed={heldKeys.includes(place.key.semitone)}
            style={keyPlace(place, total)}
            onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              pressKey(place.key.semitone);
            }}
            onPointerUp={letGo(place.key.semitone)}
            onPointerCancel={letGo(place.key.semitone)}
          >
            {place.key.isBlack
              ? ''
              : musicKey.pitchWordsInProjectKey(place.key.semitone).split(' ')[0]}
          </button>
        ))}
      </div>
    </div>
  );
}

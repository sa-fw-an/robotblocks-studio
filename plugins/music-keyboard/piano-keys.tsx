import type { CSSProperties, ReactNode } from 'react';
import type { MusicKeyService } from '../music/services';
import { KeyButton } from './key-button';
import type { PianoKey } from './key-layout';
import { KeyRow } from './key-row';
import { pitchKey } from './tool-keys';
import type { PlayingHands } from './tool-keys';

// Widths in white keys: a black key is a little over two thirds of one, like on a piano. music-keyboard.css uses
// the same share to keep a black key a full touch target on a phone.
const BLACK_WIDTH = 0.66;
const PERCENT = 100;

type KeysProps = {
  keys: readonly PianoKey[];
  heldKeys: readonly number[];
  label: string;
  musicKey: MusicKeyService;
  hands: PlayingHands;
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

type OnePianoKeyProps = KeysProps & { place: PlacedKey; total: number; isTabStop: boolean };

function OnePianoKey({ place, total, isTabStop, ...props }: OnePianoKeyProps): ReactNode {
  const { musicKey, hands } = props;
  const { semitone, isBlack } = place.key;
  const words = musicKey.pitchWordsInProjectKey(semitone);
  return (
    <KeyButton
      name={words}
      isBlack={isBlack}
      isHeld={props.heldKeys.includes(semitone)}
      isTabStop={isTabStop}
      style={keyPlace(place, total)}
      press={() => {
        hands.pressKey(pitchKey(semitone));
      }}
      release={() => {
        hands.releaseKey(pitchKey(semitone));
      }}
      tap={() => {
        hands.tapKey(pitchKey(semitone));
      }}
    >
      {isBlack ? '' : words.split(' ')[0]}
    </KeyButton>
  );
}

/** The piano keys shown. Pressing plays a key and holds it until it is let go, for recording. */
export function PianoKeys(props: KeysProps): ReactNode {
  const { keys, label } = props;
  if (keys.length === 0) return null;
  const { placed, total } = placeKeys(keys);
  return (
    <KeyRow label={label} className="music-keyboard-piano" keyCount={keys.length}>
      {(tabStop) => (
        <div className="music-keyboard-row" style={rowStyle(total)}>
          {placed.map((place, index) => (
            <OnePianoKey
              key={place.key.semitone}
              {...{ ...props, place, total }}
              isTabStop={index === tabStop}
            />
          ))}
        </div>
      )}
    </KeyRow>
  );
}

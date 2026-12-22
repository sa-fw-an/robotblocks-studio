import type { ReactNode } from 'react';
import type { MusicKeyService } from '../music/services';
import { KeyButton } from './key-button';
import { KeyRow } from './key-row';
import { keyId, keyText } from './tool-keys';
import type { PlayingHands, ToolKey } from './tool-keys';

type ExtraKeysProps = {
  hands: PlayingHands;
  keys: readonly ToolKey[];
  heldKeys: readonly ToolKey[];
  label: string;
  hertzWords: string;
  musicKey: MusicKeyService;
};

/** The tool block's hertz and drum keys, after the piano keys. Pressing plays one and holds it for recording. */
export function ExtraKeys(props: ExtraKeysProps): ReactNode {
  const { keys, hands } = props;
  if (keys.length === 0) return null;
  const heldIds = new Set(props.heldKeys.map(keyId));
  return (
    <KeyRow label={props.label} className="music-keyboard-extra" keyCount={keys.length}>
      {(tabStop) =>
        keys.map((key, index) => (
          <KeyButton
            key={keyId(key)}
            isHeld={heldIds.has(keyId(key))}
            isTabStop={index === tabStop}
            press={() => {
              hands.pressKey(key);
            }}
            release={() => {
              hands.releaseKey(key);
            }}
            tap={() => {
              hands.tapKey(key);
            }}
          >
            {keyText(key, props.hertzWords, props.musicKey)}
          </KeyButton>
        ))
      }
    </KeyRow>
  );
}

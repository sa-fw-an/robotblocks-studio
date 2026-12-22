import { useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { Words } from './ruler-row';
import type { Tapping } from './use-tapping';

type TapPadProps = {
  words: Words;
  tapping: Tapping | undefined;
  onStart: () => void;
  onTap: () => void;
  onRelease: () => void;
  onFinish: () => void;
  onCancel: () => void;
};

function padWords({ words, tapping }: TapPadProps): string {
  if (tapping === undefined) return words('startTapping');
  return tapping.countIn === undefined ? words('tapHere') : String(tapping.countIn);
}

// While tapping, Space taps, Enter keeps the rhythm and Escape drops it. A held key is one tap.
function pressPadKey(event: KeyboardEvent, props: TapPadProps): void {
  if (props.tapping === undefined || ![' ', 'Enter', 'Escape'].includes(event.key)) return;
  event.preventDefault();
  if (event.repeat) return;
  if (event.key === ' ') props.onTap();
  else if (event.key === 'Enter') props.onFinish();
  else props.onCancel();
}

/** The pad to tap a rhythm on, by mouse, finger or Space, and the button that keeps it. */
export function TapPad(props: TapPadProps): ReactNode {
  const { words, tapping } = props;
  const pad = useRef<HTMLButtonElement>(null);
  return (
    <div
      className="rhythm-maker-tap"
      onKeyDown={(event) => {
        pressPadKey(event, props);
      }}
    >
      <button
        ref={pad}
        type="button"
        className="rhythm-maker-pad"
        data-state={tapping && (tapping.countIn === undefined ? 'listening' : 'counting')}
        onPointerDown={props.onTap}
        onPointerUp={props.onRelease}
        onPointerCancel={props.onRelease}
        onKeyUp={(event) => {
          if (tapping === undefined || event.key !== ' ') return;
          event.preventDefault();
          props.onRelease();
        }}
        onClick={(event) => {
          if (tapping === undefined) {
            props.onStart();
            pad.current?.focus();
          } else if (event.detail === 0) {
            // A screen reader's press sends only a click.
            props.onTap();
          }
        }}
      >
        {padWords(props)}
      </button>
      <button type="button" disabled={tapping === undefined} onClick={props.onFinish}>
        {words('keepTaps')}
      </button>
    </div>
  );
}

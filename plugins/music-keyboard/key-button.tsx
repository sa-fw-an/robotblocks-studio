import { useRef } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from 'react';

type KeyButtonProps = {
  // The key's name for screen readers, when its words don't say it all.
  name?: string;
  isBlack?: boolean;
  isHeld: boolean;
  // Only one key of a row is a Tab stop; the arrows reach the others.
  isTabStop: boolean;
  style?: CSSProperties;
  press: () => void;
  release: () => void;
  // Plays the key for one beat: a screen reader's press has no start and end.
  tap: () => void;
  children: ReactNode;
};

function isPressKey(event: KeyboardEvent): boolean {
  return event.key === 'Enter' || event.key === ' ';
}

// Enter or Space holds the key while it is down, like a finger.
function useEnterHold({ press, release }: Pick<KeyButtonProps, 'press' | 'release'>) {
  const isDown = useRef(false);
  const letGo = () => {
    if (!isDown.current) return;
    isDown.current = false;
    release();
  };
  return {
    onKeyDown: (event: KeyboardEvent) => {
      if (!isPressKey(event) || event.altKey || event.ctrlKey || event.metaKey) return;
      // Stops the click the browser would make of it, which would play the key twice.
      event.preventDefault();
      isDown.current = true;
      press();
    },
    onKeyUp: (event: KeyboardEvent) => {
      if (!isPressKey(event)) return;
      event.preventDefault();
      letGo();
    },
    onBlur: letGo,
  };
}

/** One key to play, held with a pointer, or with Enter or Space while it has focus. */
export function KeyButton(props: KeyButtonProps): ReactNode {
  const { press, release } = props;
  const enterHold = useEnterHold(props);
  return (
    <button
      type="button"
      className="music-keyboard-key"
      data-black={props.isBlack || undefined}
      aria-label={props.name}
      aria-pressed={props.isHeld}
      tabIndex={props.isTabStop ? 0 : -1}
      style={props.style}
      onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        press();
      }}
      onPointerUp={release}
      onPointerCancel={release}
      {...enterHold}
      onClick={(event) => {
        // A pointer's click counts its presses in `detail`; a screen reader's has none.
        if (event.detail === 0) props.tap();
      }}
    >
      {props.children}
    </button>
  );
}

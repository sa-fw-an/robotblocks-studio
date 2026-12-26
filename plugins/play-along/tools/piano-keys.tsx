import { useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, MouseEvent, PointerEvent, ReactNode } from 'react';
import { computerKeyName } from '../piano';
import type { Piano, PianoKey } from '../piano';
import { pressPianoKey, releasePianoKey } from '../player';
import type { Player } from '../player';

const PERCENT = 100;
const MILLISECONDS_PER_SECOND = 1000;
// A screen reader's press has no end of its own, so the key sounds this long.
const TAP_MILLISECONDS = 400;

type PianoProps = {
  player: Player;
  piano: Piano;
  label: string;
  nameOf: (key: number) => string;
};

function isHoldKey({ key, altKey, ctrlKey, metaKey }: KeyboardEvent): boolean {
  return (key === 'Enter' || key === ' ') && !altKey && !ctrlKey && !metaKey;
}

// A key is held with a pointer, or with Enter or Space while it has the focus.
function holdHandlers(player: Player, key: number) {
  const id = `screen/${String(key)}`;
  const press = ({ timeStamp }: { timeStamp: number }) => {
    const pageTime = timeStamp / MILLISECONDS_PER_SECOND;
    pressPianoKey(player, { id, key, pageTime, hasOctave: true });
  };
  const release = () => {
    releasePianoKey(player, id);
  };
  return {
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      press(event);
    },
    onPointerUp: release,
    onPointerCancel: release,
    onKeyDown: (event: KeyboardEvent) => {
      if (!isHoldKey(event)) return;
      // Stops the click the browser makes of it, which would press the key again.
      event.preventDefault();
      press(event);
    },
    onKeyUp: (event: KeyboardEvent) => {
      if (!isHoldKey(event)) return;
      event.preventDefault();
      release();
    },
    onBlur: release,
    onClick: (event: MouseEvent) => {
      // Only a screen reader's click has no pointer press in `detail`.
      if (event.detail !== 0) return;
      press(event);
      setTimeout(release, TAP_MILLISECONDS);
    },
  };
}

// The arrows, Home and End move along the keys, as only one of them is a Tab stop.
function keyAfter(pressed: string, index: number, count: number): number | undefined {
  if (pressed === 'Home') return 0;
  if (pressed === 'End') return count - 1;
  if (pressed === 'ArrowRight') return Math.min(index + 1, count - 1);
  return pressed === 'ArrowLeft' ? Math.max(index - 1, 0) : undefined;
}

type OneKeyProps = PianoProps & { placed: PianoKey; isTabStop: boolean };

function OneKey({ player, piano, placed, nameOf, isTabStop }: OneKeyProps): ReactNode {
  const { key, isBlack, left, width } = placed;
  const [name = '', octave = ''] = nameOf(key).split(' ');
  const style: CSSProperties = {
    left: `${String((left / piano.whiteCount) * PERCENT)}%`,
    width: `${String((width / piano.whiteCount) * PERCENT)}%`,
  };
  return (
    <button
      type="button"
      className="play-along-key"
      data-black={isBlack || undefined}
      data-awaited={player.awaited.some((note) => note.key === key) || undefined}
      aria-keyshortcuts={computerKeyName(key)}
      aria-pressed={[...player.heldKeys.values()].includes(key)}
      tabIndex={isTabStop ? 0 : -1}
      style={style}
      {...holdHandlers(player, key)}
    >
      <span className={isBlack ? 'rbs-hidden' : undefined}>{name}</span>
      <span className="rbs-hidden">{` ${octave}`}</span>
      <kbd aria-hidden="true">{computerKeyName(key)}</kbd>
    </button>
  );
}

/** The piano under the notes. Each key shows its name and the letter that plays it. */
export function PianoKeys(props: PianoProps): ReactNode {
  const { piano, label } = props;
  const [chosen, setChosen] = useState(0);
  const row = useRef<HTMLDivElement>(null);
  const tabStop = Math.min(chosen, piano.keys.length - 1);
  return (
    <div
      ref={row}
      role="group"
      aria-label={label}
      className="play-along-keys"
      onKeyDown={(event) => {
        const next = keyAfter(event.key, tabStop, piano.keys.length);
        if (next === undefined) return;
        event.preventDefault();
        setChosen(next);
        row.current?.querySelectorAll('button')[next]?.focus();
      }}
    >
      {piano.keys.map((placed, index) => (
        <OneKey key={placed.key} {...props} placed={placed} isTabStop={index === tabStop} />
      ))}
    </div>
  );
}

import { useEffect, useRef } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MoveBox } from './use-number-box';

type NumberBoxProps = {
  api: PluginApi;
  box: MoveBox;
  write: (typed: Record<string, number>) => void;
  close: () => void;
};

// A box left empty, or holding no number, keeps the number it had.
function readTyped(group: HTMLElement, numbers: Record<string, number>): Record<string, number> {
  const typed = { ...numbers };
  for (const input of group.querySelectorAll('input')) {
    const number = Number(input.value);
    if (input.value.trim() !== '' && Number.isFinite(number)) typed[input.name] = number;
  }
  return typed;
}

/** A small box over a turtle move, one number field per slot: Enter writes it, Escape closes it. */
export function NumberBox({ api, box, write, close }: NumberBoxProps) {
  const groupRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const first = groupRef.current?.querySelector('input');
    first?.focus();
    first?.select();
  }, []);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' && event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Enter') write(readTyped(event.currentTarget, box.numbers));
    else close();
  };
  // Clicking away closes it, as Escape does.
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) close();
  };
  return (
    <div
      ref={groupRef}
      role="group"
      className="live-score-number-box"
      style={{ left: box.left, top: box.top }}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
    >
      {Object.entries(box.numbers).map(([slot, number]) => (
        <input
          key={slot}
          name={slot}
          type="number"
          defaultValue={number}
          aria-label={api.text.find(`slots.${slot}`)}
        />
      ))}
    </div>
  );
}

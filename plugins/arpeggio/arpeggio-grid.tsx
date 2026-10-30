import { useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { Marks } from './marks';
import { HIGHEST_SEMITONE, isInScale } from './marks';

const SCROLL_STYLE: CSSProperties = { overflowX: 'auto', maxWidth: '100%' };
const CELL_STYLE: CSSProperties = { width: 44, padding: 0 };
const HEADER_STYLE: CSSProperties = {
  padding: '0 4px',
  textAlign: 'center',
  color: 'var(--ui-muted)',
};
// The rows of the scale are tinted, as in v3, so a chord's notes are easy to find.
const SCALE_CELL_STYLE: CSSProperties = {
  ...CELL_STYLE,
  background: 'color-mix(in srgb, var(--ui-accent) 12%, var(--ui-panel))',
};
// Top row first: the octave (12 semitones up) down to the note itself (0), as v3 lists them.
const ROWS = Array.from(
  { length: HIGHEST_SEMITONE + 1 },
  (_unused, place) => HIGHEST_SEMITONE - place,
);
const MOVES: Record<string, { rows: number; steps: number }> = {
  ArrowUp: { rows: -1, steps: 0 },
  ArrowDown: { rows: 1, steps: 0 },
  ArrowLeft: { rows: 0, steps: -1 },
  ArrowRight: { rows: 0, steps: 1 },
};

type GridProps = {
  api: PluginApi;
  marks: Marks;
  soundingStep: number | undefined;
  toggle: (step: number, semitones: number) => void;
};

type Place = { row: number; step: number };

function keep(value: number, count: number): number {
  return Math.min(count - 1, Math.max(0, value));
}

type HeaderProps = { api: PluginApi; stepCount: number; soundingStep: number | undefined };

// The steps are numbered from 1; the step sounding now is shown in bold.
function GridHeader({ api, stepCount, soundingStep }: HeaderProps): ReactNode {
  return (
    <thead>
      <tr>
        <th scope="col" style={HEADER_STYLE}>
          {api.text.find('semitones')}
        </th>
        {Array.from({ length: stepCount }, (_unused, step) => (
          <th
            key={step}
            scope="col"
            style={{ ...HEADER_STYLE, fontWeight: soundingStep === step ? 'bold' : undefined }}
          >
            {step + 1}
          </th>
        ))}
      </tr>
    </thead>
  );
}

type CellProps = {
  api: PluginApi;
  place: Place;
  semitones: number;
  isMarked: boolean;
  isFocused: boolean;
  focus: () => void;
  toggle: () => void;
};

function GridCell({
  api,
  place,
  semitones,
  isMarked,
  isFocused,
  focus,
  toggle,
}: CellProps): ReactNode {
  const label = api.text
    .find('cell')
    .replace('{step}', String(place.step + 1))
    .replace('{semitones}', String(semitones));
  return (
    <button
      type="button"
      data-cell={`${String(place.row)}-${String(place.step)}`}
      tabIndex={isFocused ? 0 : -1}
      aria-pressed={isMarked}
      aria-label={label}
      style={isInScale(semitones) && !isMarked ? SCALE_CELL_STYLE : CELL_STYLE}
      onFocus={focus}
      onClick={toggle}
    />
  );
}

// One cell takes Tab at a time; the arrow keys move it, and the browser's focus with it.
function useRovingFocus(stepCount: number) {
  const [focused, setFocused] = useState<Place>({ row: ROWS.length - 1, step: 0 });
  const table = useRef<HTMLTableElement>(null);
  const onKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    const move = MOVES[event.key];
    if (move === undefined || event.shiftKey) return;
    event.preventDefault();
    // In right to left, the first step is on the right, so the arrows follow the screen (09 §9.5).
    const isRightToLeft = getComputedStyle(event.currentTarget).direction === 'rtl';
    const steps = isRightToLeft ? -move.steps : move.steps;
    const next = {
      row: keep(focused.row + move.rows, ROWS.length),
      step: keep(focused.step + steps, stepCount),
    };
    setFocused(next);
    table.current
      ?.querySelector<HTMLButtonElement>(`[data-cell="${String(next.row)}-${String(next.step)}"]`)
      ?.focus();
  };
  return { focused, setFocused, table, onKeyDown };
}

/** The grid: a row for each semitone above the note, a column for each step. One Tab stop; the arrow keys move inside (09 §13). */
export function ArpeggioGrid({ api, marks, soundingStep, toggle }: GridProps): ReactNode {
  const { focused, setFocused, table, onKeyDown } = useRovingFocus(marks.length);
  return (
    <div style={SCROLL_STYLE}>
      <table ref={table} aria-label={api.text.find('grid')} onKeyDown={onKeyDown}>
        <GridHeader api={api} stepCount={marks.length} soundingStep={soundingStep} />
        <tbody>
          {ROWS.map((semitones, row) => (
            <tr key={semitones}>
              <th scope="row" style={HEADER_STYLE}>
                {semitones}
              </th>
              {marks.map((mark, step) => (
                <td key={step} style={{ padding: 1 }}>
                  <GridCell
                    api={api}
                    place={{ row, step }}
                    semitones={semitones}
                    isMarked={mark === semitones}
                    isFocused={focused.row === row && focused.step === step}
                    focus={() => {
                      setFocused({ row, step });
                    }}
                    toggle={() => {
                      toggle(step, semitones);
                    }}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

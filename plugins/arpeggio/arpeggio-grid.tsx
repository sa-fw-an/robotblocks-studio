import { useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { cellAfterKey } from '@rbs/plugin-api';
import type { CellPlace, PluginApi } from '@rbs/plugin-api';
import type { Marks } from './marks';
import { HIGHEST_SEMITONE, isInScale } from './marks';

// Top row first: the octave (12 semitones up) down to the note itself (0).
const ROWS = Array.from(
  { length: HIGHEST_SEMITONE + 1 },
  (_unused, place) => HIGHEST_SEMITONE - place,
);

type GridProps = {
  api: PluginApi;
  marks: Marks;
  soundingStep: number | undefined;
  toggle: (step: number, semitones: number) => void;
};

type HeaderProps = { api: PluginApi; stepCount: number; soundingStep: number | undefined };

// The steps are numbered from 1; the step sounding now is shown in bold.
function GridHeader({ api, stepCount, soundingStep }: HeaderProps): ReactNode {
  return (
    <thead>
      <tr>
        <th scope="col">{api.text.find('semitones')}</th>
        {Array.from({ length: stepCount }, (_unused, step) => (
          <th key={step} scope="col" data-sounding={soundingStep === step || undefined}>
            {step + 1}
          </th>
        ))}
      </tr>
    </thead>
  );
}

type CellProps = {
  api: PluginApi;
  place: CellPlace;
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
    .replace('{step}', String(place.column + 1))
    .replace('{semitones}', String(semitones));
  return (
    <button
      type="button"
      data-cell={`${String(place.row)}-${String(place.column)}`}
      tabIndex={isFocused ? 0 : -1}
      aria-pressed={isMarked}
      aria-label={label}
      data-in-scale={isInScale(semitones) || undefined}
      onFocus={focus}
      onClick={toggle}
    />
  );
}

// One cell takes Tab at a time; the arrow keys move it, and the browser's focus with it.
// Shift with an arrow moves the marks instead, so it is left alone here.
function useRovingFocus(stepCount: number) {
  const [focused, setFocused] = useState<CellPlace>({ row: ROWS.length - 1, column: 0 });
  const table = useRef<HTMLTableElement>(null);
  const onKeyDown = (event: KeyboardEvent<HTMLTableElement>) => {
    if (event.shiftKey) return;
    const isRightToLeft = getComputedStyle(event.currentTarget).direction === 'rtl';
    const size = { rows: ROWS.length, columns: stepCount };
    const next = cellAfterKey(event.key, focused, size, isRightToLeft);
    if (next === undefined) return;
    event.preventDefault();
    setFocused(next);
    table.current
      ?.querySelector<HTMLButtonElement>(`[data-cell="${String(next.row)}-${String(next.column)}"]`)
      ?.focus();
  };
  return { focused, setFocused, table, onKeyDown };
}

/** The grid: a row for each semitone above the note, a column for each step. One Tab stop; the arrow keys move inside. */
export function ArpeggioGrid({ api, marks, soundingStep, toggle }: GridProps): ReactNode {
  const { focused, setFocused, table, onKeyDown } = useRovingFocus(marks.length);
  return (
    <div className="arpeggio-scroll">
      <table
        ref={table}
        className="arpeggio-grid"
        aria-label={api.text.find('grid')}
        onKeyDown={onKeyDown}
      >
        <GridHeader api={api} stepCount={marks.length} soundingStep={soundingStep} />
        <tbody>
          {ROWS.map((semitones, row) => (
            <tr key={semitones}>
              <th scope="row">{semitones}</th>
              {marks.map((mark, step) => (
                <td key={step} data-sounding={soundingStep === step || undefined}>
                  <GridCell
                    api={api}
                    place={{ row, column: step }}
                    semitones={semitones}
                    isMarked={mark === semitones}
                    isFocused={focused.row === row && focused.column === step}
                    focus={() => {
                      setFocused({ row, column: step });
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

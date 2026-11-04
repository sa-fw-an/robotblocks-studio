import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicKeyService } from '../music/services';
import { semitonesOfBase } from './base-pitch';
import type { BasePitch } from './base-pitch';
import { centsFromEqual, nearestSemitone } from './temperament-steps';
import type { TemperamentStep } from './temperament-steps';
import type { CustomEdits } from './use-custom-edits';

const CENTS_DECIMALS = 1;
const HERTZ_DECIMALS = 2;
const PICKED_STYLE: CSSProperties = {
  background: 'color-mix(in srgb, var(--ui-accent) 14%, transparent)',
};

type TableProps = {
  api: PluginApi;
  steps: readonly TemperamentStep[];
  base: BasePitch;
  baseHz: number;
  pickedStep: number | undefined;
  pick: (step: number) => void;
  // Only the custom temperament can be changed, so only its table gets these.
  edit?: CustomEdits;
};

type CellProps = { api: PluginApi; index: number; step: TemperamentStep; edit: CustomEdits };

// A typed change is kept when the box loses focus; Enter does the same.
function blurOnEnter(event: KeyboardEvent<HTMLInputElement>): void {
  if (event.key === 'Enter') event.currentTarget.blur();
}

// The first step is the base pitch itself, 1/1, so it can't change.
function RatioCell({ api, index, step, edit }: CellProps): ReactNode {
  return (
    <input
      key={step.ratioText}
      defaultValue={step.ratioText}
      disabled={index === 0}
      size={8}
      aria-label={api.text.find('ratioOf').replace('{number}', String(index))}
      onKeyDown={blurOnEnter}
      onBlur={(event) => {
        const typed = event.currentTarget.value;
        if (typed.trim() === step.ratioText) return;
        if (!edit.changeRatio(index, typed)) event.currentTarget.value = step.ratioText;
      }}
    />
  );
}

function CentsCell({ api, index, step, edit }: CellProps): ReactNode {
  const shown = step.cents.toFixed(CENTS_DECIMALS);
  return (
    <input
      key={shown}
      type="number"
      step={10 ** -CENTS_DECIMALS}
      defaultValue={shown}
      disabled={index === 0}
      aria-label={api.text.find('centsOf').replace('{number}', String(index))}
      onKeyDown={blurOnEnter}
      onBlur={(event) => {
        const typed = event.currentTarget.value;
        if (typed === shown) return;
        const cents = Number(typed);
        if (typed === '' || !edit.changeCents(index, cents)) event.currentTarget.value = shown;
      }}
    />
  );
}

// The nearest semitone of equal temperament, named as music names it for the project's key, and how far off it
// the step is, like `mi 4 +13.7`.
function nearestText(key: MusicKeyService, base: BasePitch, cents: number): string {
  const name = key.pitchWordsInProjectKey(semitonesOfBase(base) + nearestSemitone(cents));
  const off = centsFromEqual(cents);
  return `${name} ${off >= 0 ? '+' : ''}${off.toFixed(CENTS_DECIMALS)}`;
}

function StepRow(props: TableProps & { index: number; step: TemperamentStep }): ReactNode {
  const { api, index, step, edit } = props;
  const cellProps = { api, index, step };
  return (
    <tr style={index === props.pickedStep ? PICKED_STYLE : undefined}>
      <th scope="row">
        <button
          type="button"
          aria-label={api.text.find('playStep').replace('{number}', String(index))}
          onClick={() => {
            props.pick(index);
          }}
        >
          {index}
        </button>
      </th>
      <td>{edit === undefined ? step.ratioText : <RatioCell {...cellProps} edit={edit} />}</td>
      <td>
        {edit === undefined ? (
          step.cents.toFixed(CENTS_DECIMALS)
        ) : (
          <CentsCell {...cellProps} edit={edit} />
        )}
      </td>
      <td>{(props.baseHz * step.ratio).toFixed(HERTZ_DECIMALS)}</td>
      <td>{nearestText(api.services.get<MusicKeyService>('music.key'), props.base, step.cents)}</td>
    </tr>
  );
}

/** The temperament table: each step's ratio, cents, hertz, and how far it is from equal temperament. */
export function TemperamentTable(props: TableProps): ReactNode {
  const heads = ['step', 'ratio', 'cents', 'hertz', 'nearest'];
  return (
    <table>
      <thead>
        <tr>
          {heads.map((head) => (
            <th key={head} scope="col">
              {props.api.text.find(`table.${head}`)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {props.steps.map((step, index) => (
          <StepRow key={index} {...props} index={index} step={step} />
        ))}
      </tbody>
    </table>
  );
}

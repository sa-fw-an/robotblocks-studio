import type { KeyboardEvent, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MusicKeyService } from '../music/services';
import { semitonesOfBase } from './base-pitch';
import type { BasePitch } from './base-pitch';
import { centsFromEqual, nearestSemitone } from './temperament-steps';
import type { TemperamentStep } from './temperament-steps';
import type { CustomEdits } from './use-custom-edits';

const CENTS_DECIMALS = 1;
const HERTZ_DECIMALS = 2;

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

// A number that rounds to 0 is written without a minus sign.
function centsText(cents: number): string {
  const text = cents.toFixed(CENTS_DECIMALS);
  return Number(text) === 0 ? (0).toFixed(CENTS_DECIMALS) : text;
}

function CentsCell({ api, index, step, edit }: CellProps): ReactNode {
  const shown = centsText(step.cents);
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
  const off = centsText(centsFromEqual(cents));
  return `${name} ${off.startsWith('-') ? '' : '+'}${off}`;
}

function StepRow(props: TableProps & { index: number; step: TemperamentStep }): ReactNode {
  const { api, index, step, edit } = props;
  const cellProps = { api, index, step };
  return (
    <tr data-picked={index === props.pickedStep || undefined}>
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
        {edit === undefined ? centsText(step.cents) : <CentsCell {...cellProps} edit={edit} />}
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
    <table className="temperament-table">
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

import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { BASE_NAMES, semitoneOfName } from './base-pitch';
import type { BasePitch } from './base-pitch';
import { centsFromEqual, nearestSemitone } from './temperament-steps';
import type { TemperamentStep } from './temperament-steps';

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
};

// The nearest semitone of equal temperament, by name from the base, and how far off it the step is, like `E +13.7`.
function nearestText(base: BasePitch, cents: number): string {
  const semitone = (semitoneOfName(base.name) ?? 0) + nearestSemitone(cents);
  const name = (BASE_NAMES[((semitone % 12) + 12) % 12] ?? '').replace('#', '♯');
  const off = centsFromEqual(cents);
  return `${name} ${off >= 0 ? '+' : ''}${off.toFixed(CENTS_DECIMALS)}`;
}

function StepRow(props: TableProps & { index: number; step: TemperamentStep }): ReactNode {
  const { api, index, step } = props;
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
      <td>{step.ratioText}</td>
      <td>{step.cents.toFixed(CENTS_DECIMALS)}</td>
      <td>{(props.baseHz * step.ratio).toFixed(HERTZ_DECIMALS)}</td>
      <td>{nearestText(props.base, step.cents)}</td>
    </tr>
  );
}

/** v3's temperament table: each step's ratio, cents, hertz, and how far it is from equal temperament. */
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

import {
  addFractions,
  defineBlock,
  fractionFromNumber,
  isFraction,
  readFraction,
} from '@rbs/plugin-api';
import type { Fraction, Value } from '@rbs/plugin-api';
import { readVariable, VARIABLE_NAME_SLOT, writeVariable } from '../variables';

function readExactNumber(value: Value): Fraction | undefined {
  if (typeof value === 'number') return fractionFromNumber(value);
  if (typeof value === 'string') return readFraction(value);
  if (isFraction(value)) return value;
  return undefined;
}

export default defineBlock({
  name: 'change-by',
  palette: 'boxes',
  shape: 'command',
  slots: { name: VARIABLE_NAME_SLOT, by: { type: 'fraction', default: 1 } },
  run(ctx, { name, by }) {
    const current = readExactNumber(readVariable(ctx, name));
    if (current === undefined) return ctx.fail('variableNotNumber', { name });
    writeVariable(ctx, name, addFractions(current, by));
  },
});

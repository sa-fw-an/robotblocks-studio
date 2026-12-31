import { isPlainObject, ownField } from '@rbs/plugin-api';
import type { PlainObject, PlainValue } from '@rbs/plugin-api';
import { isSameValue } from './same-value';

type Joined = { value: PlainValue | undefined };

// Nothing saved yet counts as an object with no fields.
function fieldsOf(value: PlainValue | undefined): PlainObject | undefined {
  if (value === undefined) return {};
  return isPlainObject(value) ? value : undefined;
}

function joinFields(
  now: PlainObject,
  before: PlainObject,
  after: PlainObject,
): PlainObject | undefined {
  const joined: PlainObject = {};
  for (const field of Object.keys({ ...now, ...after })) {
    const part = joinPluginData(
      ownField(now, field),
      ownField(before, field),
      ownField(after, field),
    );
    if (part === undefined) return undefined;
    if (part.value !== undefined) joined[field] = part.value;
  }
  return joined;
}

/** The value now with one more change, from `before` to `after`, made to it, field by field. Undefined when both changed the same field. */
export function joinPluginData(
  now: PlainValue | undefined,
  before: PlainValue | undefined,
  after: PlainValue | undefined,
): Joined | undefined {
  if (isSameValue(now, before)) return { value: after };
  if (isSameValue(before, after)) return { value: now };
  const [nowFields, beforeFields, afterFields] = [fieldsOf(now), fieldsOf(before), fieldsOf(after)];
  if (!nowFields || !beforeFields || !afterFields) return undefined;
  const joined = joinFields(nowFields, beforeFields, afterFields);
  if (joined === undefined) return undefined;
  const isGone = after === undefined && Object.keys(joined).length === 0;
  return { value: isGone ? undefined : joined };
}

import { isList } from './plain-value';
import type { BlockId, ProjectSlotValue } from './project';

/** The id of the block plugged into a slot, if one is: a slot saves it as `{ block: id }`. */
export function pluggedBlockId(value: ProjectSlotValue | undefined): BlockId | undefined {
  if (typeof value !== 'object' || value === null || isList(value)) return undefined;
  if (!('block' in value)) return undefined;
  return typeof value.block === 'string' ? value.block : undefined;
}

/** The id of the asset a file slot points to, if it does: a slot saves it as `{ asset: id }`. */
export function assetIdOf(value: ProjectSlotValue | undefined): string | undefined {
  if (typeof value !== 'object' || value === null || isList(value)) return undefined;
  if (!('asset' in value)) return undefined;
  return typeof value.asset === 'string' ? value.asset : undefined;
}

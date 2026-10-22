import type { PlainValue } from '@rbs/plugin-api';

const OWN_PREFIX = 'sound.';

/** The slot shows the short name of the sound plugin's own instruments: `sound.piano` shows as `piano`. */
export function instrumentToText(value: PlainValue): string {
  if (typeof value !== 'string') return '';
  return value.startsWith(OWN_PREFIX) ? value.slice(OWN_PREFIX.length) : value;
}

/** Reads typed text as a full instrument name: `piano` or `Sound.Piano` both give `sound.piano`. */
export function instrumentFromText(text: string): string | undefined {
  const name = text.trim().toLowerCase().replaceAll(' ', '-');
  if (name === '') return undefined;
  return name.includes('.') ? name : `${OWN_PREFIX}${name}`;
}

import { fractionToNumber, isFraction, isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { colorFromHex } from './color-model';
import type { StageColor } from './services';

// A hue on its own gets a new turtle's shade and grey, so `set color 70` looks as lessons expect (11 §5.3).
const HUE_SHADE = 50;
const HUE_GREY = 100;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

function readNumber(text: string): number | undefined {
  const trimmed = text.trim();
  if (trimmed === '') return undefined;
  const number = Number(trimmed);
  return Number.isFinite(number) ? number : undefined;
}

/** A colour from a hue alone, with a new turtle's shade and grey. */
export function colorFromHue(hue: number): StageColor {
  return { hue, shade: HUE_SHADE, grey: HUE_GREY };
}

/** Reads typed text as a colour slot value: `70` is a hue, `70, 50, 100` is hue, shade and grey, `#ff0000` is looked up. */
export function colorFromText(text: string): number | StageColor | undefined {
  const trimmed = text.trim();
  if (HEX_COLOR.test(trimmed)) return colorFromHex(trimmed);
  const numbers = trimmed.split(',').map(readNumber);
  const [hue, shade, grey] = numbers;
  if (numbers.length === 1 && hue !== undefined) return hue;
  if (numbers.length !== 3 || hue === undefined || shade === undefined || grey === undefined) {
    return undefined;
  }
  return { hue, shade, grey };
}

function isColorObject(value: PlainValue): value is StageColor {
  if (!isPlainObject(value)) return false;
  const { hue, shade, grey } = value;
  return typeof hue === 'number' && typeof shade === 'number' && typeof grey === 'number';
}

// A number is a hue, text is read as typed, a colour value is kept (04 §6.1).
/** Reads any value as a colour, or gives undefined when it isn't one. */
export function readColor(value: PlainValue): StageColor | undefined {
  if (typeof value === 'number') return colorFromHue(value);
  if (isPlainObject(value) && isFraction(value)) return colorFromHue(fractionToNumber(value));
  if (isColorObject(value)) return { hue: value.hue, shade: value.shade, grey: value.grey };
  if (typeof value !== 'string') return undefined;
  const read = colorFromText(value);
  return typeof read === 'number' ? colorFromHue(read) : read;
}

/** A colour slot value as text, in the form `colorFromText` reads back. */
export function colorToText(value: PlainValue): string {
  if (typeof value === 'number' || typeof value === 'string') return String(value);
  if (!isColorObject(value)) return '';
  return `${value.hue}, ${value.shade}, ${value.grey}`;
}

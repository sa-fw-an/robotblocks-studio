import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PickerProps, PlainValue, WheelRing } from '@rbs/plugin-api';
import { colorToCss } from './color-model';
import { colorFromText, colorToText, readColor } from './color-reading';
import { findHueName, NAMED_COLORS } from './named-colors';
import type { StageColor } from './services';

// v3's colour wheels: a hue every 10, and shade and grey in quarters (11 §5.2).
const HUES = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90];
const QUARTERS = [0, 25, 50, 75, 100];
const RING_PARTS = ['hue', 'shade', 'grey'] as const;
const SWATCH_SIZE_PX = 44;

function makeRing(
  label: string,
  values: number[],
  word: (value: number) => string,
  picked: number,
) {
  return {
    label,
    wedges: values.map((value) => ({ key: String(value), word: word(value) })),
    picked: values.includes(picked) ? String(picked) : undefined,
  } satisfies WheelRing;
}

function withPicked(color: StageColor, ring: number, key: string): StageColor {
  const part = RING_PARTS[ring];
  if (part === undefined) throw new Error(`The colour picker has no ring ${ring}`);
  return { ...color, [part]: Number(key) };
}

/** The `stage.color` picker: rings for hue, shade and grey, a box for any colour, and a swatch of it. */
export function ColorPicker(props: PickerProps): ReactNode {
  const { Wheel } = props.parts;
  const find = (key: string) => props.api.text.find(key);
  const [color, setColor] = useState(() => readColor(props.value) ?? NAMED_COLORS.white);
  const hueWord = (hue: number) => {
    const name = findHueName(hue);
    return name === undefined ? String(hue) : find(`picker.colors.${name}`);
  };
  const rings = [
    makeRing(find('picker.hue'), HUES, hueWord, color.hue),
    makeRing(find('picker.shade'), QUARTERS, String, color.shade),
    makeRing(find('picker.grey'), QUARTERS, String, color.grey),
  ];
  // The swatch follows every value the Wheel previews, picked or typed.
  const preview = (value: PlainValue) => {
    setColor((shown) => readColor(value) ?? shown);
    props.preview(value);
  };
  return (
    <div>
      <div
        role="img"
        aria-label={find('picker.swatch')}
        style={{ width: SWATCH_SIZE_PX, height: SWATCH_SIZE_PX, background: colorToCss(color) }}
      />
      <Wheel
        picker={{ ...props, preview }}
        label={find('picker.label')}
        rings={rings}
        startText={colorToText(props.value)}
        onPick={(ring, key) => colorToText(withPicked(color, ring, key))}
        read={colorFromText}
      />
    </div>
  );
}

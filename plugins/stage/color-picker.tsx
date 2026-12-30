import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PickerProps, PlainValue, WheelRing } from '@rbs/plugin-api';
import { colorToCss } from './color-model';
import { colorFromText, colorToText, readColor } from './color-reading';
import { findHueName, NAMED_COLORS } from './named-colors';
import type { StageColor } from './services';

// The colour wheels: a hue every 10, and shade and grey in quarters.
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

// A button per named colour; picking one sets the slot at once, as a name list's choice does.
function NamedColorPicks({ picker }: { picker: PickerProps }) {
  const find = (key: string) => picker.api.text.find(key);
  return (
    <div role="group" aria-label={find('picker.namedColors')} className="rbs-picker-row">
      {Object.entries(NAMED_COLORS).map(([name, color]) => (
        <button
          key={name}
          type="button"
          // The background setting already names every named colour, in every language.
          aria-label={find(`settings.background.${name}`)}
          className="rbs-picker-button"
          style={{ background: colorToCss(color) }}
          onClick={() => {
            picker.commit(color);
          }}
        />
      ))}
    </div>
  );
}

function Swatch({ words, color }: { words: string; color: StageColor }) {
  return (
    <div
      role="img"
      aria-label={words}
      style={{ width: SWATCH_SIZE_PX, height: SWATCH_SIZE_PX, background: colorToCss(color) }}
    />
  );
}

/** The `stage.color` picker: rings for hue, shade and grey, a box for any colour, a swatch of it, and named colours. */
export function ColorPicker(props: PickerProps): ReactNode {
  const { Wheel } = props.parts;
  const find = (key: string) => props.api.text.find(key);
  const startColor = readColor(props.value) ?? NAMED_COLORS.white;
  const [color, setColor] = useState(startColor);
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
  const clearPreview = () => {
    setColor(startColor);
    props.clearPreview();
  };
  return (
    <div className="rbs-picker-column">
      <Swatch words={find('picker.swatch')} color={color} />
      <Wheel
        picker={{ ...props, preview, clearPreview }}
        label={find('picker.label')}
        rings={rings}
        startText={colorToText(props.value)}
        onPick={(ring, key) => colorToText(withPicked(color, ring, key))}
        read={colorFromText}
      />
      <NamedColorPicks picker={props} />
    </div>
  );
}

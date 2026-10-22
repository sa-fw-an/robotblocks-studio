import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PickerProps, PluginApi, WheelRing } from '@rbs/plugin-api';
import { familyOf, MIDDLE_C_HZ } from './instruments';
import type { Family } from './instruments';
import { instrumentFromText, instrumentToText } from './instrument-names';
import type { SoundService } from './services';

const FAMILIES: readonly Family[] = [
  'keys',
  'bowed',
  'plucked',
  'wind',
  'percussion',
  'electronic',
  'more',
];
const PREVIEW = { channel: 'preview', hz: MIDDLE_C_HZ, length: 0.5, volume: 80 };

function findSound(api: PluginApi): SoundService {
  return api.services.get<SoundService>('sound');
}

// Other plugins' words can't be looked up, so their instruments show by full name (09 §9).
function instrumentWord(api: PluginApi, instrument: string): string {
  const text = instrumentToText(instrument);
  return text === instrument ? instrument : api.text.find(`instruments.${text}`);
}

// A preview plays at once: a run time already past plays now (07 §4.3).
function previewInstrument(api: PluginApi, instrument: string): void {
  const runTimeNow = api.time.now() - api.time.toClockTime(0);
  findSound(api).play({ ...PREVIEW, instrument, at: runTimeNow });
}

function makeRings(api: PluginApi, family: Family, picked: string | undefined): WheelRing[] {
  const instruments = findSound(api).listInstruments();
  const families = FAMILIES.filter((each) => instruments.some((name) => familyOf(name) === each));
  const inFamily = instruments.filter((name) => familyOf(name) === family);
  return [
    {
      label: api.text.find('picker.families'),
      wedges: families.map((each) => ({ key: each, word: api.text.find(`families.${each}`) })),
      picked: family,
    },
    {
      label: api.text.find('picker.instruments'),
      wedges: inFamily.map((name) => ({ key: name, word: instrumentWord(api, name) })),
      picked,
    },
  ];
}

/** The `sound.instrument` picker: a family on the inner ring, then an instrument, which plays a note (11 §5.4). */
export function InstrumentPicker(props: PickerProps): ReactNode {
  const { api, parts } = props;
  const [picked, setPicked] = useState(typeof props.value === 'string' ? props.value : undefined);
  const [family, setFamily] = useState(familyOf(picked ?? ''));
  const onPick = (ring: number, key: string): string => {
    const pickedFamily = FAMILIES.find((each) => each === key);
    if (ring === 0 && pickedFamily !== undefined) {
      setFamily(pickedFamily);
      return instrumentToText(picked ?? '');
    }
    setPicked(key);
    previewInstrument(api, key);
    return instrumentToText(key);
  };
  return (
    <parts.Wheel
      picker={props}
      label={api.text.find('picker.label')}
      rings={makeRings(api, family, picked)}
      startText={instrumentToText(props.value)}
      onPick={onPick}
      read={instrumentFromText}
    />
  );
}

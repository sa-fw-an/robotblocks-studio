import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PickerProps, PlainObject, PlainValue, PluginApi, WheelRing } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { BELLS, DRUMS, EFFECTS, findKitSound, instrumentName } from './kit';
import type { KitSound } from './kit';

// A short tap, quieter than a full note, so trying drums in the picker is not too loud.
const PREVIEW_SECONDS = 0.25;
const PREVIEW_VOLUME = 50;
const PREVIEW_CHANNEL = 'drums.picker';

// The drum wheel shows a family on the inner ring, then the sounds of that family.
const FAMILIES = { drums: DRUMS, bells: BELLS };
type Family = keyof typeof FAMILIES;

/** Reads typed text as a kit sound's id, like `kick`, or gives undefined when the kit has none. */
export function readDrum(text: string): string | undefined {
  return findKitSound(text.trim())?.id;
}

// A slot's `pickerOptions.list` picks which sounds its wheel shows (08 §11.1).
function listFor(pickerOptions: PlainObject): 'drums' | 'effects' {
  return pickerOptions.list === 'effects' ? 'effects' : 'drums';
}

function familyOf(id: string | undefined): Family {
  return BELLS.some((sound) => sound.id === id) ? 'bells' : 'drums';
}

function playPreview(api: PluginApi, sound: KitSound): void {
  api.services.get<SoundService>('sound').hitNow({
    channel: PREVIEW_CHANNEL,
    instrument: instrumentName(sound),
    length: PREVIEW_SECONDS,
    volume: PREVIEW_VOLUME,
  });
}

function soundRing(api: PluginApi, sounds: readonly KitSound[], picked: string | undefined) {
  const wedges = sounds.map((sound) => ({
    key: sound.id,
    word: api.text.find(`sounds.${sound.id}`),
  }));
  return { label: api.text.find('picker.sounds'), wedges, picked };
}

function makeRings(api: PluginApi, family: Family, picked: string | undefined): WheelRing[] {
  const familyRing: WheelRing = {
    label: api.text.find('picker.families'),
    wedges: [
      { key: 'drums', word: api.text.find('picker.drums') },
      { key: 'bells', word: api.text.find('picker.bells') },
    ],
    picked: family,
  };
  return [familyRing, soundRing(api, FAMILIES[family], picked)];
}

/** The picker for a `drums.drum` slot: a wheel of drums and bells, or of sound effects. Picking one plays it. */
export function DrumWheel(props: PickerProps): ReactNode {
  const { api, parts } = props;
  const list = listFor(props.pickerOptions);
  const [picked, setPicked] = useState(typeof props.value === 'string' ? props.value : undefined);
  const [family, setFamily] = useState(familyOf(picked));
  const picker: PickerProps = {
    ...props,
    preview(value: PlainValue) {
      const sound = findKitSound(value);
      if (sound !== undefined) playPreview(api, sound);
      props.preview(value);
    },
  };
  // Picking a family only changes the outer ring; the box keeps the sound picked so far.
  const onPick = (ring: number, key: string): string => {
    if (list === 'drums' && ring === 0) {
      setFamily(key === 'bells' ? 'bells' : 'drums');
      return picked ?? '';
    }
    setPicked(key);
    return key;
  };
  const rings =
    list === 'effects' ? [soundRing(api, EFFECTS, picked)] : makeRings(api, family, picked);
  return (
    <parts.Wheel
      picker={picker}
      label={api.text.find(`picker.${list}`)}
      rings={rings}
      startText={typeof props.value === 'string' ? props.value : ''}
      onPick={onPick}
      read={readDrum}
    />
  );
}

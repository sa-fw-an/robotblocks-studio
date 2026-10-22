import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PickerProps, PlainObject, PlainValue, PluginApi, WheelRing } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { ANIMALS, BELLS, DRUMS, EFFECTS, findKitSound, instrumentName } from './kit';
import type { KitSound } from './kit';

// A short tap, quieter than a full note, so trying drums in the picker is not too loud.
const PREVIEW_SECONDS = 0.25;
const PREVIEW_VOLUME = 50;
const PREVIEW_CHANNEL = 'drums.picker';

type Family = { key: string; sounds: readonly KitSound[] };
type List = 'drums' | 'effects';

// Each wheel shows a family on the inner ring, then the sounds of that family.
const FAMILIES: Record<List, readonly [Family, ...Family[]]> = {
  drums: [
    { key: 'drums', sounds: DRUMS },
    { key: 'bells', sounds: BELLS },
  ],
  effects: [
    { key: 'effects', sounds: EFFECTS },
    { key: 'animals', sounds: ANIMALS },
  ],
};

/** Reads typed text as a kit sound's id, like `kick`, or gives undefined when the kit has none. */
export function readDrum(text: string): string | undefined {
  return findKitSound(text.trim())?.id;
}

// A slot's `pickerOptions.list` picks which sounds its wheel shows (08 §11.1).
function listFor(pickerOptions: PlainObject): List {
  return pickerOptions.list === 'effects' ? 'effects' : 'drums';
}

// The family holding the sound, or the list's first family when none does.
function familyOf(list: List, id: string | undefined): Family {
  const families = FAMILIES[list];
  return families.find((family) => family.sounds.some((sound) => sound.id === id)) ?? families[0];
}

function findFamily(list: List, key: string): Family {
  return FAMILIES[list].find((family) => family.key === key) ?? FAMILIES[list][0];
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

function makeRings(api: PluginApi, list: List, family: Family, picked: string | undefined) {
  const familyRing: WheelRing = {
    label: api.text.find('picker.families'),
    wedges: FAMILIES[list].map(({ key }) => ({ key, word: api.text.find(`picker.${key}`) })),
    picked: family.key,
  };
  return [familyRing, soundRing(api, family.sounds, picked)];
}

/** The picker for a `drums.drum` slot: a wheel of drums and bells, or of sound effects and animals. Picking one plays it. */
export function DrumWheel(props: PickerProps): ReactNode {
  const { api, parts } = props;
  const list = listFor(props.pickerOptions);
  const [picked, setPicked] = useState(typeof props.value === 'string' ? props.value : undefined);
  const [family, setFamily] = useState(familyOf(list, picked));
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
    if (ring === 0) {
      setFamily(findFamily(list, key));
      return picked ?? '';
    }
    setPicked(key);
    return key;
  };
  return (
    <parts.Wheel
      picker={picker}
      label={api.text.find(`picker.${list}`)}
      rings={makeRings(api, list, family, picked)}
      startText={typeof props.value === 'string' ? props.value : ''}
      onPick={onPick}
      read={readDrum}
    />
  );
}

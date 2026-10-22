import type { ReactNode } from 'react';
import type { PickerProps, PlainObject, PlainValue, PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import { DRUMS, EFFECTS, findKitSound, instrumentName } from './kit';
import type { KitSound } from './kit';

// A short tap, quieter than a full note, so trying drums in the picker is not too loud.
const PREVIEW_SECONDS = 0.25;
const PREVIEW_VOLUME = 50;
const PREVIEW_CHANNEL = 'drums.picker';

/** Reads typed text as a kit sound's id, like `kick`, or gives undefined when the kit has none. */
export function readDrum(text: string): string | undefined {
  return findKitSound(text.trim())?.id;
}

// A slot's `pickerOptions.list` picks which sounds its wheel shows (08 §11.1).
function listFor(pickerOptions: PlainObject): 'drums' | 'effects' {
  return pickerOptions.list === 'effects' ? 'effects' : 'drums';
}

function playPreview(api: PluginApi, sound: KitSound): void {
  const soundService = api.services.get<SoundService>('sound');
  const instrument = instrumentName(sound);
  void soundService.load([instrument]).then(() => {
    // The run time of "now": a booking that isn't ahead of the clock plays at once (07 §4.4).
    const runTimeNow = api.time.now() - api.time.toClockTime(0);
    soundService.hit({
      channel: PREVIEW_CHANNEL,
      instrument,
      at: runTimeNow,
      length: PREVIEW_SECONDS,
      volume: PREVIEW_VOLUME,
    });
  });
}

/** The picker for a `drums.drum` slot: one ring of drums or sound effects. Picking one plays it. */
export function DrumWheel(props: PickerProps): ReactNode {
  const { Wheel } = props.parts;
  const list = listFor(props.pickerOptions);
  const sounds = list === 'effects' ? EFFECTS : DRUMS;
  const wedges = sounds.map((sound) => ({
    key: sound.id,
    word: props.api.text.find(`sounds.${sound.id}`),
  }));
  const picked = typeof props.value === 'string' ? props.value : undefined;
  const picker: PickerProps = {
    ...props,
    preview(value: PlainValue) {
      const sound = findKitSound(value);
      if (sound !== undefined) playPreview(props.api, sound);
      props.preview(value);
    },
  };
  const label = props.api.text.find(`picker.${list}`);
  return (
    <Wheel
      picker={picker}
      label={label}
      rings={[{ label, wedges, picked }]}
      startText={picked ?? ''}
      onPick={(_ring, key) => key}
      read={readDrum}
    />
  );
}

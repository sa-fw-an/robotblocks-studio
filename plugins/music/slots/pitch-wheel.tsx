import { useState } from 'react';
import type { PickerProps, PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../../sound/services';
import { hertzOf, semitoneOf } from '../pitch-hertz';
import { FIRST_PITCH, pitchToText } from '../pitch-names';
import type { PitchValue } from '../pitch-names';
import { pitchValueToText, readPitch, readTypedPitch } from '../pitch-value';
import { INSTRUMENT_SETTING, PITCH_NAMES_SETTING } from '../settings';
import { defaultTuning } from '../thread-state';
import { pickPitchPart, pitchRings } from './pitch-rings';

const PREVIEW_SECONDS = 0.5;
const PREVIEW_VOLUME = 50;
const PREVIEW_CHANNEL = 'music-preview';

// Picking a wedge plays the pitch at once, with the settings' key and instrument (08 §11.1).
function playPreview(api: PluginApi, pitch: PitchValue): void {
  const tuning = defaultTuning(api.settings);
  const semitone = semitoneOf(pitch, tuning);
  if (semitone === undefined) return;
  // The run time of "now": a booking that isn't ahead of the clock plays at once (07 §4.4).
  const runTimeNow = api.time.now() - api.time.toClockTime(0);
  api.services.get<SoundService>('sound').play({
    channel: PREVIEW_CHANNEL,
    instrument: api.settings.read(INSTRUMENT_SETTING),
    hz: hertzOf(semitone, tuning.a4),
    at: runTimeNow,
    length: PREVIEW_SECONDS,
    volume: PREVIEW_VOLUME,
  });
}

function startPitch(props: PickerProps): PitchValue {
  const pitch = readPitch(props.value);
  return pitch === undefined || typeof pitch === 'number' ? FIRST_PITCH : pitch;
}

/** The picker for a `music.pitch` slot: a wheel of names, sharps and flats, and octaves, with a box for any pitch or hertz (08 §11). */
export function PitchWheel(props: PickerProps) {
  const { api } = props;
  const [pitch, setPitch] = useState(() => startPitch(props));
  const labels = {
    name: api.text.find('pitch-wheel.name'),
    accidental: api.text.find('pitch-wheel.accidental'),
    octave: api.text.find('pitch-wheel.octave'),
  };
  return (
    <props.parts.Wheel
      picker={props}
      label={api.text.find('pitch-wheel.label')}
      rings={pitchRings(pitch, api.settings.read(PITCH_NAMES_SETTING), labels)}
      startText={pitchValueToText(props.value)}
      onPick={(ring, key) => {
        const picked = pickPitchPart(pitch, ring, key);
        setPitch(picked);
        playPreview(api, picked);
        return pitchToText(picked);
      }}
      read={readTypedPitch}
    />
  );
}

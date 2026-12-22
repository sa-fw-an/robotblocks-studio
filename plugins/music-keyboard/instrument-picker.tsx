import type { ReactNode } from 'react';
import { Dropdown } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundNamesService, SoundService } from '../sound/services';

type PickerProps = {
  api: PluginApi;
  instrument: string;
  setInstrument: (instrument: string) => void;
};

/** Picks the instrument the keys play and the blocks are written for. */
export function InstrumentPicker({ api, instrument, setInstrument }: PickerProps): ReactNode {
  const instruments = api.services.get<SoundService>('sound').listTunedInstruments();
  const names = api.services.get<SoundNamesService>('sound.names');
  const label = api.text.find('instrument');
  return (
    <div className="music-keyboard-field">
      <span aria-hidden="true">{label}</span>
      <Dropdown
        label={label}
        options={instruments.map((name) => ({ value: name, label: names.nameOf(name) }))}
        value={instrument}
        onChange={setInstrument}
      />
    </div>
  );
}

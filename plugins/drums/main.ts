import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import playDrumBlock from './blocks/play-drum';
import setDrumBlock from './blocks/set-drum';
import playEffectBlock from './blocks/play-effect';
import playNoiseBlock from './blocks/play-noise';
import setDrumVolumeBlock from './blocks/set-drum-volume';
import colors from './colors';
import { DrumWheel, readDrum } from './drum-wheel';
import { KIT, NOISES, findKitSound, instrumentName } from './kit';

function registerKit(api: PluginApi): void {
  const sound = api.services.get<SoundService>('sound');
  for (const kitSound of [...KIT, ...NOISES]) {
    sound.registerInstrument(instrumentName(kitSound), {
      kind: 'synth',
      synth: kitSound.synth,
      hz: kitSound.hz,
    });
  }
}

// Only the drums the project names are made ready before Play (07 §10.1).
async function loadNamedDrums(api: PluginApi): Promise<void> {
  const instruments: string[] = [];
  for (const value of api.program.findSlotValues('drums.drum')) {
    const kitSound = findKitSound(value);
    if (kitSound !== undefined) instruments.push(instrumentName(kitSound));
  }
  for (const value of api.program.findSlotValues('dropdown')) {
    const noise = findKitSound(value, NOISES);
    if (noise !== undefined) instruments.push(instrumentName(noise));
  }
  await api.services.get<SoundService>('sound').load(instruments);
}

export default definePlugin({
  blocks: [playDrumBlock, setDrumBlock, playEffectBlock, playNoiseBlock, setDrumVolumeBlock],
  palettes: [{ name: 'drum', color: 'drum' }],
  colors,
  slotTypes: [
    {
      name: 'drum',
      holds: 'text',
      toText: String,
      fromText: readDrum,
      picker: DrumWheel,
    },
  ],
  start: registerKit,
  run: { prepare: loadNamedDrums },
});

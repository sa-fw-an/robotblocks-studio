import { definePlugin } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { SoundService } from '../sound/services';
import playDrumBlock from './blocks/play-drum';
import setDrumBlock from './blocks/set-drum';
import mapPitchToDrumBlock from './blocks/map-pitch-to-drum';
import playEffectBlock from './blocks/play-effect';
import playNoiseBlock from './blocks/play-noise';
import setDrumVolumeBlock from './blocks/set-drum-volume';
import fixedDrumBlock from './blocks/fixed-drum';
import colors from './colors';
import { DrumWheel, readDrum } from './drum-wheel';
import { KIT, NOISES, findKitSound, instrumentName, sampleUrl } from './kit';
import { makeNamesService } from './sound-names';
import { DRUMS_TEMPLATES } from './templates';

// Noise has no pitch, so the hz a synth's hit plays at is never used.
const NO_PITCH_HZ = 0;

// Drums play as recorded, to their end. Nothing loads until a project uses it.
function registerKit(api: PluginApi): void {
  const sound = api.services.get<SoundService>('sound');
  for (const kitSound of KIT) {
    sound.registerInstrument(instrumentName(kitSound), {
      kind: 'unpitched-sample',
      url: sampleUrl(kitSound),
      defaultVolume: kitSound.defaultVolume,
    });
  }
  for (const noise of NOISES) {
    sound.registerInstrument(instrumentName(noise), {
      kind: 'synth',
      synth: noise.synth,
      hz: NO_PITCH_HZ,
    });
  }
}

// Only the drums the project names are made ready before Play.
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
  blocks: [
    playDrumBlock,
    fixedDrumBlock,
    setDrumBlock,
    playEffectBlock,
    playNoiseBlock,
    setDrumVolumeBlock,
    mapPitchToDrumBlock,
  ],
  palettes: [{ name: 'drum', color: 'drum', icon: 'cylinder', area: 'tone' }],
  templates: DRUMS_TEMPLATES,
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
  start(api) {
    registerKit(api);
    api.services.provide('drums.names', makeNamesService(api));
  },
  run: { prepare: loadNamedDrums },
});

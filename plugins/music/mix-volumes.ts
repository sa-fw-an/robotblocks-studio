import { isPlainObject } from '@rbs/plugin-api';
import type { BlockId, EditStep, PlainObject, PlainValue, Project } from '@rbs/plugin-api';

/** A volume that leaves the sound as it is, which every stack and the whole song have until it is changed. */
export const FULL_MIX_VOLUME = 100;

// Where the mix is kept in music's plugin data.
const MIX_FIELDS = ['stackVolumes', 'songVolume'];

/** One slider of the mix: a stack's, or the whole song's when `stack` is null. */
export type MixSlider = { stack: BlockId | null; volume: number };

// Plugin data comes from a project file, so anything but a number from 0 to 100 is put right.
function readVolume(value: PlainValue | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return FULL_MIX_VOLUME;
  return Math.min(Math.max(value, 0), FULL_MIX_VOLUME);
}

function musicData(project: Project): PlainObject {
  const data = project.pluginData.music;
  return isPlainObject(data) ? data : {};
}

function stackVolumes(project: Project): PlainObject {
  const { stackVolumes: saved } = musicData(project);
  return isPlainObject(saved) ? saved : {};
}

/** The saved volume of a stack, or of the whole song when `stack` is null: 0 to 100. */
export function savedMixVolume(project: Project, stack: BlockId | null): number {
  if (stack === null) return readVolume(musicData(project).songVolume);
  return readVolume(stackVolumes(project)[stack]);
}

/** How loud a stack's threads play: its own volume, scaled by the whole song's. A slider being dragged counts before it is saved. */
export function mixVolumeOf(project: Project, stack: BlockId, dragged: MixSlider | null): number {
  const volumeOf = (slider: BlockId | null): number =>
    dragged !== null && dragged.stack === slider ? dragged.volume : savedMixVolume(project, slider);
  return (volumeOf(stack) * volumeOf(null)) / FULL_MIX_VOLUME;
}

// Volumes of deleted blocks go on the way, and a full volume is not kept.
function volumesAfter(project: Project, { stack, volume }: MixSlider): PlainObject {
  const kept = Object.entries({ ...stackVolumes(project), ...(stack && { [stack]: volume }) });
  return Object.fromEntries(
    kept.filter(([id, value]) => project.blocks[id] && readVolume(value) !== FULL_MIX_VOLUME),
  );
}

/** The edit step that saves one slider. With every slider full again, music's data is as if there were no mix. */
export function makeMixStep(project: Project, slider: MixSlider): EditStep {
  const before = project.pluginData.music;
  // Music's plugin data holds more than the mix, like mutes and named temperaments, so the rest is kept.
  const otherData = Object.fromEntries(
    Object.entries(musicData(project)).filter(([field]) => !MIX_FIELDS.includes(field)),
  );
  const volumes = volumesAfter(project, slider);
  const songVolume = slider.stack === null ? slider.volume : savedMixVolume(project, null);
  const after = {
    ...otherData,
    ...(Object.keys(volumes).length === 0 ? {} : { stackVolumes: volumes }),
    ...(songVolume === FULL_MIX_VOLUME ? {} : { songVolume }),
  };
  const isEmpty = Object.keys(after).length === 0;
  const change = { kind: 'setPluginData' as const, plugin: 'music', before };
  return {
    label: slider.stack === null ? 'music.mix.songVolume' : 'music.mix.stackVolume',
    source: 'user',
    changes: [isEmpty ? change : { ...change, after }],
    focus: slider.stack === null ? [] : [slider.stack],
  };
}

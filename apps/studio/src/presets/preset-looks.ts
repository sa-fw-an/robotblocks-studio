// Files, not inline data, so a card can draw one with `<use>` and its colours follow the theme.
import artPicture from './pictures/art.svg?no-inline';
import musicPicture from './pictures/music.svg?no-inline';
import starterPicture from './pictures/starter.svg?no-inline';
import studioPicture from './pictures/studio.svg?no-inline';

/** What a shipped preset's card shows in the start's picker: its picture, and the block colour of its family. */
type PresetLook = { picture: string; color: string };

// Each picture file holds one SVG element with this id.
function pictureOf(file: string): string {
  return `${file}#picture`;
}

const PRESET_LOOKS: Readonly<Record<string, PresetLook>> = {
  starter: { picture: pictureOf(starterPicture), color: 'logic.flow' },
  music: { picture: pictureOf(musicPicture), color: 'music.pitch' },
  art: { picture: pictureOf(artPicture), color: 'turtle.pen' },
  studio: { picture: pictureOf(studioPicture), color: 'logic.boolean' },
};

/** The picture and colour of a shipped preset's card, or nothing for a preset opened from a file. */
export function findPresetLook(presetId: string): PresetLook | undefined {
  return PRESET_LOOKS[presetId];
}

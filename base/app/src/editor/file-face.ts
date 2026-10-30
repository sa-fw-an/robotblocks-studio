import { isPlainObject, ROW_HEIGHT } from '@rbs/plugin-api';
import type {
  IconName,
  Project,
  ProjectAsset,
  ProjectSlotValue,
  SlotDefinition,
} from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import { kindOf } from '../pickers/open-slot';

/** What a file slot shows: what it wants while empty, a picture's thumbnail, or the chosen file's name (08 §4.2). */
export type FileFace =
  | { shows: 'wanted'; icon: IconName }
  | { shows: 'picture'; asset: ProjectAsset }
  | { shows: 'name'; icon: IconName | undefined };

/** The size of the icon a file slot shows, and the gap after it, in px. */
export const FILE_ICON_SIZE = 16;
export const FILE_ICON_GAP = 4;
/** A picture's thumbnail is a square that fits the slot's row, with a little room above and below. */
export const THUMBNAIL_SIZE = ROW_HEIGHT - 8;

// A file slot's kind is the first part of a media type, like `image` for `image/png` (04 §5.2).
const KIND_ICONS: Record<string, IconName> = { image: 'image', audio: 'speaker' };
const KIND_WORDS: Record<string, string> = {
  image: 'editor.choosePicture',
  audio: 'editor.chooseSound',
};

/** The project file a file slot holds, or undefined while none is chosen or its entry is gone. */
export function chosenAsset(
  project: Project,
  value: ProjectSlotValue | undefined,
): ProjectAsset | undefined {
  if (!isPlainObject(value) || !('asset' in value)) return undefined;
  return project.assets.find((asset) => asset.id === value.asset);
}

/** The words an empty file slot shows and says, like "Choose a picture", so a tap's job is clear. */
export function wantedFileWords(slot: SlotDefinition, findText: FindText): string {
  return findText(KIND_WORDS[kindOf(slot) ?? ''] ?? 'editor.chooseFile');
}

/** How a file slot is drawn for the value it holds. */
export function findFileFace(
  project: Project,
  slot: SlotDefinition,
  value: ProjectSlotValue,
): FileFace {
  const kind = kindOf(slot) ?? '';
  const asset = chosenAsset(project, value);
  if (asset === undefined) return { shows: 'wanted', icon: KIND_ICONS[kind] ?? 'file' };
  if (kind === 'image') return { shows: 'picture', asset };
  return { shows: 'name', icon: KIND_ICONS[kind] };
}

/** How wide a file slot's icon or thumbnail is, with the gap before its words. */
export function fileFaceWidth(face: FileFace): number {
  if (face.shows === 'picture') return THUMBNAIL_SIZE;
  return face.icon === undefined ? 0 : FILE_ICON_SIZE + FILE_ICON_GAP;
}

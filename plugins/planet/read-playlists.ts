import { fieldsOf, listOf, numberOr, textOr } from './read-fields';
import { readProject } from './read-projects';
import type { SharedProject } from './read-projects';

/** What a playlist says of itself. */
export type PlaylistWords = { name: string; description: string };

/** A playlist as a card shows it. Its cover is the first project in it, or null while it has none to show. */
export type PlaylistSummary = PlaylistWords & {
  id: string;
  maker: string;
  projectCount: number;
  cover: { repoName: string; hasThumbnail: boolean } | null;
  // Hidden after a report: only its maker still sees it.
  isHidden: boolean;
  // Whether the project asked about is in it.
  hasProject: boolean;
};

/** A playlist with its projects in order. `notShownCount` tells its maker how many more are in it, but not shared now. */
export type Playlist = PlaylistSummary & { projects: SharedProject[]; notShownCount: number };

function readSummary(value: unknown): PlaylistSummary | undefined {
  const fields = fieldsOf(value);
  if (fields === undefined || typeof fields.id !== 'string') return undefined;
  const cover = textOr(fields.cover, '');
  return {
    id: fields.id,
    name: textOr(fields.name, ''),
    description: textOr(fields.description, ''),
    maker: textOr(fields.maker, ''),
    projectCount: numberOr(fields.projectCount, 0),
    cover: cover === '' ? null : { repoName: cover, hasThumbnail: fields.coverHasThumbnail === 1 },
    isHidden: fields.isHiddenHere === 1,
    hasProject: fields.hasProject === 1,
  };
}

/** The playlists in an answer from `/playlists/mine` or `/playlists/by`. */
export function readPlaylists(value: unknown): PlaylistSummary[] | undefined {
  const data = fieldsOf(value)?.data;
  return Array.isArray(data) ? listOf(data, readSummary) : undefined;
}

/** One playlist with its projects, or undefined when the answer isn't one. */
export function readPlaylist(value: unknown): Playlist | undefined {
  const summary = readSummary(value);
  const fields = fieldsOf(value);
  if (summary === undefined || !Array.isArray(fields?.projects)) return undefined;
  return {
    ...summary,
    projects: listOf(fields.projects, readProject),
    notShownCount: numberOr(fields.notShownCount, 0),
  };
}

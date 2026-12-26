import { getDb, numberOf, textOf } from '../lib/db.ts';
import type { Row } from '../lib/db.ts';
import { PUBLIC_PROJECT_COLUMNS } from './project-columns.ts';

// Only a project that is shared now counts or shows. The rest keep their places, for when they are shared again.
const SHOWN_PROJECTS = `
  FROM playlist_projects JOIN projects ON projects.repoName = playlist_projects.repoName
  WHERE playlistId = playlists.id AND visible = 1`;

// `cover` is the first project, whose picture stands for the playlist.
const SUMMARY = `
  SELECT playlists.id, name, playlists.description, username AS maker, isHiddenHere,
    playlists.updatedAt,
    (SELECT count(*) ${SHOWN_PROJECTS}) AS projectCount,
    (SELECT projects.repoName ${SHOWN_PROJECTS} ORDER BY place LIMIT 1) AS cover,
    (SELECT hasThumbnail ${SHOWN_PROJECTS} ORDER BY place LIMIT 1) AS coverHasThumbnail
  FROM playlists JOIN accounts ON accounts.id = playlists.accountId`;

/** Every playlist of an account, last changed first, each with `hasProject`: whether `repoName` is in it. */
export function listOwnPlaylists(accountId: number, repoName: string): Row[] {
  const hasProject = getDb().prepare(
    'SELECT 1 FROM playlist_projects WHERE playlistId = ? AND repoName = ?',
  );
  return getDb()
    .prepare(`${SUMMARY} WHERE accountId = ? ORDER BY playlists.updatedAt DESC`)
    .all(accountId)
    .map((row) => ({
      ...row,
      hasProject: hasProject.get(textOf(row, 'id'), repoName) === undefined ? 0 : 1,
    }));
}

/** The playlists others see on a maker's page: none that is hidden, or has nothing to show. */
export function listMakerPlaylists(username: string): Row[] {
  return getDb()
    .prepare(
      `SELECT * FROM (${SUMMARY} WHERE username = ? AND isHiddenHere = 0)
       WHERE projectCount > 0 ORDER BY updatedAt DESC`,
    )
    .all(username);
}

function countNotShown(id: string): number {
  const row = getDb()
    .prepare(
      `SELECT count(*) AS total
       FROM playlist_projects JOIN projects ON projects.repoName = playlist_projects.repoName
       WHERE playlistId = ? AND visible = 0`,
    )
    .get(id);
  return row === undefined ? 0 : numberOf(row, 'total');
}

/** One playlist with its projects in order, or undefined when there is none that `accountId` may see. Its owner
 * also gets `notShownCount`: how many projects in it are not shared now. */
export function readPlaylist(id: string, accountId: number | undefined) {
  const row = getDb().prepare('SELECT accountId, isHiddenHere FROM playlists WHERE id = ?').get(id);
  if (row === undefined) return undefined;
  const isOwner = row.accountId === accountId;
  if (row.isHiddenHere === 1 && !isOwner) return undefined;
  const summary = getDb().prepare(`${SUMMARY} WHERE playlists.id = ?`).get(id);
  const projects = getDb()
    .prepare(
      `SELECT ${PUBLIC_PROJECT_COLUMNS}
       FROM playlist_projects JOIN projects ON projects.repoName = playlist_projects.repoName
       WHERE playlistId = ? AND visible = 1 ORDER BY place`,
    )
    .all(id);
  const forOwner = isOwner ? { notShownCount: countNotShown(id) } : {};
  return { ...summary, projects, ...forOwner };
}

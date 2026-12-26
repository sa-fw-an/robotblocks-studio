import { getDb, numberOf, runInTransaction, textOf } from '../lib/db.ts';
import { httpError } from '../lib/http-error.ts';
import { makePlaylistId } from '../lib/secret-codes.ts';
import type { PlaylistWords } from './playlist-words.ts';

// Far more than a class or a fan needs, and small enough that no account fills the disk.
const MOST_PLAYLISTS = 50;
const MOST_PROJECTS = 100;

/** A playlist, and the account that asks to change it. */
export type OwnPlaylist = { id: string; accountId: number };

// Someone else's playlist gets the same answer as none at all.
function checkOwner({ id, accountId }: OwnPlaylist): void {
  const row = getDb()
    .prepare('SELECT 1 FROM playlists WHERE id = ? AND accountId = ?')
    .get(id, accountId);
  if (row === undefined) throw httpError(404, 'no-playlist');
}

// Two playlists of one person with the same name could not be told apart. It also stops one sent twice.
function checkNameIsFree(name: string, { id, accountId }: OwnPlaylist): void {
  const others = getDb()
    .prepare('SELECT name FROM playlists WHERE accountId = ? AND id <> ?')
    .all(accountId, id);
  const plain = (text: string) => text.normalize().toLowerCase();
  if (others.some((other) => plain(textOf(other, 'name')) === plain(name))) {
    throw httpError(409, 'playlist-name-taken');
  }
}

function countOf(table: 'playlists' | 'playlist_projects', where: string, value: string | number) {
  const row = getDb().prepare(`SELECT count(*) AS total FROM ${table} WHERE ${where} = ?`);
  return numberOf(row.get(value) ?? {}, 'total');
}

function markChanged(id: string): void {
  getDb()
    .prepare('UPDATE playlists SET updatedAt = ? WHERE id = ?')
    .run(new Date().toISOString(), id);
}

/** Checks that the playlist is the account's own, then runs `change` on it, all kept together or not at all. */
function changeOwn(playlist: OwnPlaylist, change: () => void): void {
  runInTransaction(getDb(), () => {
    checkOwner(playlist);
    change();
    markChanged(playlist.id);
  });
}

/** Makes an empty playlist, and gives back its id. */
export function makePlaylist(accountId: number, { name, description }: PlaylistWords): string {
  const id = makePlaylistId();
  runInTransaction(getDb(), () => {
    checkNameIsFree(name, { id, accountId });
    if (countOf('playlists', 'accountId', accountId) >= MOST_PLAYLISTS) {
      throw httpError(409, 'too-many-playlists');
    }
    getDb()
      .prepare(
        'INSERT INTO playlists (id, accountId, name, description, updatedAt) VALUES (?, ?, ?, ?, ?)',
      )
      .run(id, accountId, name, description, new Date().toISOString());
  });
  return id;
}

/** Gives a playlist a new name and description. */
export function changePlaylistWords(playlist: OwnPlaylist, words: PlaylistWords): void {
  changeOwn(playlist, () => {
    checkNameIsFree(words.name, playlist);
    getDb()
      .prepare('UPDATE playlists SET name = ?, description = ? WHERE id = ?')
      .run(words.name, words.description, playlist.id);
  });
}

function namesInOrder(id: string): string[] {
  return getDb()
    .prepare('SELECT repoName FROM playlist_projects WHERE playlistId = ? ORDER BY place')
    .all(id)
    .map((row) => textOf(row, 'repoName'));
}

/** Adds a shared project at the end. One that is in it already stays where it is. */
export function addToPlaylist(playlist: OwnPlaylist, repoName: string): void {
  changeOwn(playlist, () => {
    if (namesInOrder(playlist.id).includes(repoName)) return;
    // A project that is not shared gets the same answer as none, so this never tells that it is there.
    const shared = getDb().prepare('SELECT 1 FROM projects WHERE repoName = ? AND visible = 1');
    if (shared.get(repoName) === undefined) throw httpError(404, 'not-shared');
    if (countOf('playlist_projects', 'playlistId', playlist.id) >= MOST_PROJECTS) {
      throw httpError(409, 'playlist-full');
    }
    getDb()
      .prepare(
        `INSERT INTO playlist_projects (playlistId, repoName, place)
         SELECT ?, ?, COALESCE(max(place), 0) + 1 FROM playlist_projects WHERE playlistId = ?`,
      )
      .run(playlist.id, repoName, playlist.id);
  });
}

/** Takes a project out. One that is not in it any more changes nothing. */
export function removeFromPlaylist(playlist: OwnPlaylist, repoName: string): void {
  changeOwn(playlist, () => {
    getDb()
      .prepare('DELETE FROM playlist_projects WHERE playlistId = ? AND repoName = ?')
      .run(playlist.id, repoName);
  });
}

/** Takes out every project that is not shared now. */
export function removeNotShown(playlist: OwnPlaylist): void {
  changeOwn(playlist, () => {
    getDb()
      .prepare(
        `DELETE FROM playlist_projects WHERE playlistId = ?
         AND repoName IN (SELECT repoName FROM projects WHERE visible = 0)`,
      )
      .run(playlist.id);
  });
}

// It names the two projects, not their numbers, so a list changed meanwhile in another tab is never mixed up.
/** Puts a project before another one, or at the end without one. When either is gone, the order stays. */
export function moveInPlaylist(playlist: OwnPlaylist, repoName: string, before?: string): void {
  changeOwn(playlist, () => {
    const names = namesInOrder(playlist.id);
    if (!names.includes(repoName) || repoName === before) return;
    if (before !== undefined && !names.includes(before)) return;
    const others = names.filter((name) => name !== repoName);
    const at = before === undefined ? others.length : others.indexOf(before);
    const setPlace = getDb().prepare(
      'UPDATE playlist_projects SET place = ? WHERE playlistId = ? AND repoName = ?',
    );
    for (const [index, name] of others.toSpliced(at, 0, repoName).entries()) {
      setPlace.run(index + 1, playlist.id, name);
    }
  });
}

/** Deletes a playlist for good. The projects in it stay on Planet. */
export function deletePlaylist(playlist: OwnPlaylist): void {
  checkOwner(playlist);
  getDb().prepare('DELETE FROM playlists WHERE id = ?').run(playlist.id);
}

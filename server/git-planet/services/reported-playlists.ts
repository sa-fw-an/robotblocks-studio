import { getDb, numberOf, runInTransaction, textOf } from '../lib/db.ts';
import { httpError } from '../lib/http-error.ts';
import type { Report } from './reported-projects.ts';

/** A playlist with its reports, newest first. `isHiddenHere` when whoever runs the server hid it. */
export type ReportedPlaylist = {
  id: string;
  name: string;
  description: string;
  maker: string;
  projectCount: number;
  isHiddenHere: boolean;
  reports: Report[];
};

const MOST_REASON_CHARS = 1_000;
// This many say enough. More about the same playlist are thanked for, and not kept.
const MOST_ABOUT_ONE = 20;
const MOST_REPORTS = 1_000;

function countReports(where = '', ...values: string[]): number {
  const row = getDb().prepare(`SELECT count(*) AS total FROM playlist_reports ${where}`);
  return numberOf(row.get(...values) ?? {}, 'total');
}

/** Keeps a report about a playlist others can see. A new one from the same sender takes the place of their last. */
export function reportPlaylist(playlistId: string, reason: string, sentBy: string): void {
  if (reason.length > MOST_REASON_CHARS) throw httpError(400, 'too-long');
  const db = getDb();
  runInTransaction(db, () => {
    const isShown = db.prepare('SELECT 1 FROM playlists WHERE id = ? AND isHiddenHere = 0');
    if (isShown.get(playlistId) === undefined) throw httpError(404, 'no-playlist');
    db.prepare('DELETE FROM playlist_reports WHERE playlistId = ? AND sentBy = ?').run(
      playlistId,
      sentBy,
    );
    if (countReports('WHERE playlistId = ?', playlistId) >= MOST_ABOUT_ONE) return;
    if (countReports() >= MOST_REPORTS) throw httpError(507, 'reports-full');
    db.prepare(
      'INSERT INTO playlist_reports (playlistId, reason, sentBy, sentAt) VALUES (?, ?, ?, ?)',
    ).run(playlistId, reason.trim() || 'No reason provided.', sentBy, new Date().toISOString());
  });
}

function reportsAbout(playlistId: string): Report[] {
  return getDb()
    .prepare('SELECT * FROM playlist_reports WHERE playlistId = ? ORDER BY number DESC')
    .all(playlistId)
    .map((row) => ({
      number: numberOf(row, 'number'),
      reason: textOf(row, 'reason'),
      sentAt: textOf(row, 'sentAt'),
    }));
}

/** Every playlist that was reported or hidden, the most reported first. */
export function listReportedPlaylists(): ReportedPlaylist[] {
  return getDb()
    .prepare(
      `SELECT playlists.id, name, description, username, isHiddenHere,
         (SELECT count(*) FROM playlist_projects WHERE playlistId = playlists.id) AS projectCount
       FROM playlists JOIN accounts ON accounts.id = accountId
       WHERE isHiddenHere = 1 OR playlists.id IN (SELECT playlistId FROM playlist_reports)`,
    )
    .all()
    .map((row) => ({
      id: textOf(row, 'id'),
      name: textOf(row, 'name'),
      description: textOf(row, 'description'),
      maker: textOf(row, 'username'),
      projectCount: numberOf(row, 'projectCount'),
      isHiddenHere: numberOf(row, 'isHiddenHere') === 1,
      reports: reportsAbout(textOf(row, 'id')),
    }))
    .sort((first, second) => second.reports.length - first.reports.length);
}

/** Hides a playlist from everyone but its maker, or shows it again. */
export function setPlaylistHidden(id: string, isHidden: boolean): void {
  getDb()
    .prepare('UPDATE playlists SET isHiddenHere = ? WHERE id = ?')
    .run(isHidden ? 1 : 0, id);
}

/** Forgets the reports about one playlist, up to the number of the newest one that was read. */
export function dismissPlaylistReports(id: string, upTo: number): void {
  getDb()
    .prepare('DELETE FROM playlist_reports WHERE playlistId = ? AND number <= ?')
    .run(id, upTo);
}

/** Deletes a reported playlist for good, with its reports. False when there is none. */
export function deleteReportedPlaylist(id: string): boolean {
  return getDb().prepare('DELETE FROM playlists WHERE id = ?').run(id).changes > 0;
}

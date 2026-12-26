import { leavePlaylist } from '../planet-address';
import { deletePlaylist, reportPlaylist } from '../playlist-calls';
import type { PlaylistSummary } from '../read-playlists';
import { withSession } from './task-parts';
import type { TaskParts } from './task-parts';

/** The text key for a playlist that is not there, or not any more. */
export const NO_PLAYLIST = 'problems.noPlaylist';

/** Deletes a playlist of mine, and goes back to where it was opened from. */
export function deletePlaylistTask(parts: TaskParts, { id }: PlaylistSummary): Promise<string> {
  return withSession(parts, async ({ token }) => {
    const answer = await deletePlaylist(parts.server, id, token);
    // No such playlist means it is deleted already, like in another tab.
    if (!answer.isOk && answer.problem !== NO_PLAYLIST) return answer.problem;
    parts.planet.notePlaylistChange();
    leavePlaylist(parts.planet);
    return 'done.playlistDeleted';
  });
}

/** Reports a playlist, with the reason given, and remembers it here. */
export async function reportPlaylistTask(
  parts: TaskParts,
  { id }: PlaylistSummary,
  reason: string,
): Promise<string> {
  const report = { playlistId: id, description: reason.trim() };
  const answer = await reportPlaylist(parts.server, report);
  if (!answer.isOk) return answer.problem;
  // An id is random, so it is never also a project's name.
  parts.planet.remember((memory) => ({ ...memory, reported: [...memory.reported, id] }));
  return 'done.reported';
}

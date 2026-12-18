import { getDb, numberOf, runInTransaction } from '../lib/db.ts';

/** Who likes or unlikes which project. */
type LikeProjectInput = { repoName: string; userId: string; like: boolean };

function likesOf(repoName: string): number | null {
  const row = getDb()
    .prepare('SELECT likes FROM projects WHERE repoName = ? AND visible = 1')
    .get(repoName);
  return row === undefined ? null : numberOf(row, 'likes');
}

// Each person counts once: a second like, or an unlike with no like before, changes nothing.
function changeLike({ repoName, userId, like }: LikeProjectInput): boolean {
  const db = getDb();
  if (like) {
    const added = db
      .prepare('INSERT OR IGNORE INTO project_likes (repoName, userId) VALUES (?, ?)')
      .run(repoName, userId);
    if (added.changes === 0) return false;
    db.prepare('UPDATE projects SET likes = likes + 1 WHERE repoName = ?').run(repoName);
    return true;
  }
  const removed = db
    .prepare('DELETE FROM project_likes WHERE repoName = ? AND userId = ?')
    .run(repoName, userId);
  if (removed.changes === 0) return false;
  db.prepare('UPDATE projects SET likes = MAX(likes - 1, 0) WHERE repoName = ?').run(repoName);
  return true;
}

/** Likes or unlikes a published project. `liked` says whether that changed anything. Null when there is no such project. */
export function likeProject(input: LikeProjectInput) {
  return runInTransaction(getDb(), () => {
    if (likesOf(input.repoName) === null) return null;
    const wasChanged = changeLike(input);
    return { repoName: input.repoName, liked: wasChanged, likes: likesOf(input.repoName) ?? 0 };
  });
}

/** A published project's likes, or null when there is no such project. */
export function getLikeCount(repoName: string) {
  const likes = likesOf(repoName);
  return likes === null ? null : { likes };
}

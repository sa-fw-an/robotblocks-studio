import { getDb, textOf } from '../lib/db.ts';

// A second try comes within minutes, or when a computer is online again; older ones are only clutter.
const KEPT_DAYS = 30;

// Saves still being made, so a second try that comes too soon waits for the first instead of saving again.
const underWay = new Map<string, Promise<string>>();

function findAnswer(sendKey: string): string | undefined {
  const row = getDb().prepare('SELECT answer FROM sent_saves WHERE sendKey = ?').get(sendKey);
  return row === undefined ? undefined : textOf(row, 'answer');
}

function keepAnswer(sendKey: string, answer: string): void {
  const db = getDb();
  db.prepare("DELETE FROM sent_saves WHERE createdAt < datetime('now', ?)").run(
    `-${KEPT_DAYS} days`,
  );
  db.prepare('INSERT OR REPLACE INTO sent_saves (sendKey, answer) VALUES (?, ?)').run(
    sendKey,
    answer,
  );
}

async function saveAndKeep(sendKey: string, save: () => Promise<string>): Promise<string> {
  const answer = await save();
  keepAnswer(sendKey, answer);
  return answer;
}

/** Saves once for each `sendKey`: when the app never got the answer and sends the same save again, it gets the first
 * answer back. With no key, from an older app, it always saves. */
export async function saveOnce(
  sendKey: string | undefined,
  save: () => Promise<string>,
): Promise<string> {
  if (sendKey === undefined) return save();
  const answer = findAnswer(sendKey);
  if (answer !== undefined) return answer;
  const first = underWay.get(sendKey);
  if (first !== undefined) return first;
  const saving = saveAndKeep(sendKey, save);
  underWay.set(sendKey, saving);
  try {
    return await saving;
  } finally {
    underWay.delete(sendKey);
  }
}

/** Forgets the saves of a deleted project, so its name is not kept, and no second try is told it is still there. */
export function forgetSaves(repoName: string): void {
  const edits = `edit:${repoName}:`;
  getDb()
    .prepare('DELETE FROM sent_saves WHERE answer = ? OR substr(sendKey, 1, length(?)) = ?')
    .run(repoName, edits, edits);
}

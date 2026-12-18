import { expect, test } from 'vitest';
import { openDatabase, runInTransaction } from '../../git-planet/lib/db.ts';

test("Node's SQLite has FTS5, which Planet's search needs", () => {
  const db = openDatabase(':memory:');

  const options = db
    .prepare('PRAGMA compile_options')
    .all()
    .map((row) => row.compile_options);

  expect(options).toContain('ENABLE_FTS5');
});

test('the search index follows each new, changed and replaced project', () => {
  const db = openDatabase(':memory:');
  const find = (word: string) =>
    db.prepare('SELECT repoName FROM projects_fts WHERE projects_fts MATCH ?').all(word);
  db.prepare("INSERT INTO projects (repoName, projectName) VALUES ('song', 'Thunder')").run();
  db.prepare("UPDATE projects SET projectName = 'Rain' WHERE repoName = 'song'").run();
  db.prepare(
    "INSERT OR REPLACE INTO projects (repoName, projectName) VALUES ('song', 'Snow')",
  ).run();

  expect(find('thunder')).toEqual([]);
  expect(find('rain')).toEqual([]);
  expect(find('snow')).toEqual([{ repoName: 'song' }]);
});

test('runInTransaction keeps none of the changes when its work throws', () => {
  const db = openDatabase(':memory:');

  expect(() =>
    runInTransaction(db, () => {
      db.prepare("INSERT INTO projects (repoName) VALUES ('half-done')").run();
      throw new Error('stopped');
    }),
  ).toThrow('stopped');
  expect(db.prepare('SELECT count(*) AS total FROM projects').get()).toEqual({ total: 0 });
});

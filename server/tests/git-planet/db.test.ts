import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, onTestFinished, test } from 'vitest';
import { DROP_SEARCH_INDEX, SEARCH_INDEX } from '../../git-planet/lib/db-tables.ts';
import { openDatabase, runInTransaction } from '../../git-planet/lib/db.ts';

test("Node's SQLite has FTS5, which Planet's search needs", () => {
  const db = openDatabase(':memory:');

  const options = db
    .prepare('PRAGMA compile_options')
    .all()
    .map((row) => row.compile_options);

  expect(options).toContain('ENABLE_FTS5');
});

test('the search index follows each new, changed and deleted project', () => {
  const db = openDatabase(':memory:');
  const find = (word: string) =>
    db.prepare('SELECT repoName FROM projects_fts WHERE projects_fts MATCH ?').all(word);
  db.prepare("INSERT INTO projects (repoName, projectName) VALUES ('song', 'Thunder')").run();
  db.prepare("UPDATE projects SET projectName = 'Rain' WHERE repoName = 'song'").run();

  expect(find('thunder')).toEqual([]);
  expect(find('rain')).toEqual([{ repoName: 'song' }]);
  db.prepare("UPDATE projects SET theme = 'loop,calm' WHERE repoName = 'song'").run();
  expect(find('calm')).toEqual([{ repoName: 'song' }]);
  db.prepare("DELETE FROM projects WHERE repoName = 'song'").run();
  expect(find('rain')).toEqual([]);
});

test('an older database, whose index has no tags, gets them when it is opened', () => {
  const folder = mkdtempSync(join(tmpdir(), 'planet-db-'));
  onTestFinished(() => {
    rmSync(folder, { recursive: true });
  });
  const path = join(folder, 'projects.sqlite');
  const older = openDatabase(path);
  older.exec(DROP_SEARCH_INDEX);
  older.exec(SEARCH_INDEX.replaceAll(/, (NULLIF\(\w+\.)?theme(, 'default'\))?/g, ''));
  older.prepare("INSERT INTO projects (repoName, theme) VALUES ('song', 'loop,calm')").run();
  older.prepare("INSERT INTO projects (repoName, theme) VALUES ('untagged', 'default')").run();
  older.close();

  const db = openDatabase(path);
  onTestFinished(() => {
    db.close();
  });

  const search = db.prepare('SELECT repoName FROM projects_fts WHERE projects_fts MATCH ?');
  expect(search.all('calm')).toEqual([{ repoName: 'song' }]);
  expect(search.all('default')).toEqual([]);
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

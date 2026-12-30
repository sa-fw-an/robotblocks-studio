import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { backup } from 'node:sqlite';
import type { DatabaseSync } from 'node:sqlite';
import { gitHostMode } from '../git-planet/lib/choose-git-host.ts';
import { openDatabase, textOf } from '../git-planet/lib/db.ts';
import { git } from '../git-planet/lib/local-git.ts';
import { isSafeName, localGithubDir, repoFolder } from '../git-planet/lib/local-github-paths.ts';

// A save that lands while its folder is copied can spoil the copy. The next try is a moment later.
const MOST_TRIES = 5;
// The whole database in one step: in smaller ones, SQLite starts again each time someone saves.
const ALL_PAGES = 2 ** 31 - 1;

function checkJsonFiles(folder: string): void {
  for (const name of readdirSync(folder)) {
    if (name.endsWith('.json')) JSON.parse(readFileSync(join(folder, name), 'utf8'));
  }
}

async function checkRepo(folder: string): Promise<void> {
  checkJsonFiles(folder);
  await git(folder, ['fsck', '--full', '--no-dangling']);
}

/** Copies a folder until `check` finds the copy whole. False when the folder is gone. */
async function copyFolder(
  from: string,
  to: string,
  check: (folder: string) => void | Promise<void>,
): Promise<boolean> {
  for (let triesLeft = MOST_TRIES - 1; existsSync(from); triesLeft -= 1) {
    try {
      await rm(to, { recursive: true, force: true });
      await cp(from, to, { recursive: true });
      await check(to);
      return true;
    } catch (error) {
      if (triesLeft === 0) throw error;
    }
  }
  await rm(to, { recursive: true, force: true });
  return false;
}

async function copyDatabase(live: DatabaseSync, path: string): Promise<DatabaseSync> {
  await backup(live, path, { rate: ALL_PAGES });
  const copy = openDatabase(path);
  const problems = [
    ...copy
      .prepare('PRAGMA integrity_check')
      .all()
      .filter((row) => row.integrity_check !== 'ok'),
    ...copy.prepare('PRAGMA foreign_key_check').all(),
  ];
  if (problems.length > 0) throw new Error(`The database is broken: ${JSON.stringify(problems)}`);
  return copy;
}

const findRow = (db: DatabaseSync, repoName: string) =>
  db.prepare('SELECT 1 FROM projects WHERE repoName = ?').get(repoName);

/** Copies the repo of each project in the copied database. One deleted since then leaves that database too. */
async function copyRepos(live: DatabaseSync, copy: DatabaseSync, folder: string): Promise<void> {
  const names = copy
    .prepare('SELECT repoName FROM projects')
    .all()
    .map((row) => textOf(row, 'repoName'))
    // A project from long ago may have a name no repo can have.
    .filter(isSafeName);
  for (const name of names) {
    const from = repoFolder(name);
    const isCopied = await copyFolder(
      from,
      join(folder, relative(localGithubDir(), from)),
      checkRepo,
    );
    if (isCopied) continue;
    if (findRow(live, name) !== undefined) throw new Error(`The project ${name} has no repo`);
    copy.prepare('DELETE FROM projects WHERE repoName = ?').run(name);
  }
}

/** Makes a whole copy of Planet in `folder` while the server runs, laid out as in the server's data folder. */
export async function copyPlanet(databasePath: string, folder: string): Promise<void> {
  // Opening it would make an empty one, and an empty backup would take a good one's place.
  if (!existsSync(databasePath)) throw new Error('There is no Planet here to copy');
  await mkdir(folder, { recursive: true });
  const live = openDatabase(databasePath);
  const copy = await copyDatabase(live, join(folder, 'projects.sqlite'));
  try {
    // On the real GitHub the repos are there, not on this computer.
    if (gitHostMode() === 'real') return;
    const repos = join(folder, 'git-planet');
    await copyRepos(live, copy, repos);
    // One folder for each organisation, with the reports in JSON files.
    const reports = join(localGithubDir(), 'issues');
    for (const org of existsSync(reports) ? readdirSync(reports) : []) {
      await copyFolder(join(reports, org), join(repos, 'issues', org), checkJsonFiles);
    }
  } finally {
    copy.close();
    live.close();
  }
}

/** Packs the copy to the standard output, which `back-up.sh` keeps in a file. */
async function sendPacked(folder: string): Promise<void> {
  const tar = spawn('tar', ['-cz', '-C', folder, '.'], { stdio: ['ignore', 'inherit', 'inherit'] });
  await once(tar, 'close');
  if (tar.exitCode !== 0) throw new Error('The copy could not be packed');
}

if (import.meta.main) {
  const databasePath = process.env.SQLITE_PATH ?? '';
  const folder = join(dirname(databasePath), 'backup-copy');
  // One that was stopped halfway may have left its copy.
  await rm(folder, { recursive: true, force: true });
  try {
    await copyPlanet(databasePath, folder);
    await sendPacked(folder);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

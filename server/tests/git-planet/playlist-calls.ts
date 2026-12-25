import type { AddressInfo } from 'node:net';
import { onTestFinished } from 'vitest';
import { readConfig } from '../../config.ts';
import { getDb } from '../../git-planet/lib/db.ts';
import { fieldOf } from '../../json.ts';
import { planet } from '../../routes/planet.ts';
import { planetPlaylists } from '../../routes/planet-playlists.ts';
import { makeServer } from '../../start-server.ts';
import { sendAs } from './planet-server.ts';

/** Starts the server with Planet and its playlists, on a free port, and gives back where Planet's routes start. */
export async function startWithPlaylists(): Promise<string> {
  // Each test's callers are strangers behind a proxy, so the hourly limits can tell them apart.
  const config = readConfig({ GIT_PLANET: 'on', TRUST_PROXY: 'yes' });
  const server = makeServer(config, [planetPlaylists, planet]);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  onTestFinished(() => {
    server.close();
  });
  // A server listening on a port gives its address as an AddressInfo, never as a pipe name.
  const { port } = server.address() as AddressInfo;
  return `http://127.0.0.1:${port}/api/github`;
}

/** Adds projects others can see, straight into the lists: a playlist never reads their repos. */
export function addShared(...repoNames: string[]): void {
  const add = getDb().prepare(
    'INSERT OR IGNORE INTO projects (repoName, projectName) VALUES (?, ?)',
  );
  for (const repoName of repoNames) add.run(repoName, `Title of ${repoName}`);
}

export function setShared(repoName: string, isShared: boolean): void {
  getDb()
    .prepare('UPDATE projects SET visible = ? WHERE repoName = ?')
    .run(isShared ? 1 : 0, repoName);
}

/** Makes a playlist with these projects in it, and gives back its id. */
export async function makePlaylistOf(
  address: string,
  username: string,
  name: string,
  repoNames: readonly string[] = [],
): Promise<string> {
  const { body } = await sendAs(username)(address, 'POST', '/playlists/make', { name });
  const playlistId = String(fieldOf(body, 'id'));
  for (const repoName of repoNames) {
    await sendAs(username)(address, 'POST', '/playlists/add', { playlistId, repoName });
  }
  return playlistId;
}

/** What a caller sees of a playlist: the names of its projects in order, or the status that refused it. */
export async function projectsIn(address: string, id: string, username: string | null = null) {
  const { status, body } = await sendAs(username)(address, 'GET', `/playlists/one/${id}`);
  const projects = fieldOf(body, 'projects');
  if (!Array.isArray(projects)) return status;
  return projects.map((project: unknown) => fieldOf(project, 'repoName'));
}

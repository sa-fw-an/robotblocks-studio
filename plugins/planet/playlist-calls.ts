import type { ServerCheckService } from '../server-check/services';
import { askPlanet, checked, NOT_FOUND } from './planet-request';
import type { Answer, PlanetCall } from './planet-request';
import { readPlaylist, readPlaylists } from './read-playlists';
import type { Playlist, PlaylistSummary, PlaylistWords } from './read-playlists';

/** One change to a playlist of mine, by the server's name for it. `before` names the project it goes in front of;
 * left out, it goes to the end. */
export type PlaylistChange =
  | ({ kind: 'change' } & PlaylistWords)
  | { kind: 'add' | 'remove'; repoName: string }
  | { kind: 'move'; repoName: string; before?: string }
  | { kind: 'removeNotShown' };

/** The text key for a server from before playlists. */
export const PLAYLISTS_OFF = 'problems.playlistsOff';

// A server with playlists says so when one is missing. Any other "not found" is an older server, without the route.
async function askPlaylists(
  server: ServerCheckService,
  call: PlanetCall,
): Promise<Answer<unknown>> {
  const answer = await askPlanet(server, { ...call, path: `/playlists${call.path}` });
  const isOldServer = !answer.isOk && answer.problem === NOT_FOUND;
  return isOldServer ? { isOk: false, problem: PLAYLISTS_OFF } : answer;
}

/** One playlist by its id. With its maker's token, it also says how many projects are not shown. */
export async function fetchPlaylist(
  server: ServerCheckService,
  id: string,
  token?: string,
): Promise<Answer<Playlist>> {
  const path = `/one/${encodeURIComponent(id)}`;
  return checked(await askPlaylists(server, { path, token }), readPlaylist);
}

/** Every playlist of the signed-in person, each saying whether `repoName` is in it. */
export async function listMyPlaylists(
  server: ServerCheckService,
  token: string,
  repoName = '',
): Promise<Answer<PlaylistSummary[]>> {
  const path = `/mine?repoName=${encodeURIComponent(repoName)}`;
  return checked(await askPlaylists(server, { path, token }), readPlaylists);
}

/** The playlists a maker shows to everyone. */
export async function listMakerPlaylists(
  server: ServerCheckService,
  maker: string,
): Promise<Answer<PlaylistSummary[]>> {
  const path = `/by/${encodeURIComponent(maker)}`;
  return checked(await askPlaylists(server, { path }), readPlaylists);
}

/** Makes a playlist, still empty. */
export async function makePlaylist(
  server: ServerCheckService,
  words: PlaylistWords,
  token: string,
): Promise<Answer<Playlist>> {
  const call = { path: '/make', method: 'POST' as const, body: words, token };
  return checked(await askPlaylists(server, call), readPlaylist);
}

/** Changes a playlist of mine, and gives it back as it is now, with what another tab changed too. */
export async function changePlaylist(
  server: ServerCheckService,
  { id, change }: { id: string; change: PlaylistChange },
  token: string,
): Promise<Answer<Playlist>> {
  const { kind, ...rest } = change;
  const body = { playlistId: id, ...rest };
  return checked(
    await askPlaylists(server, { path: `/${kind}`, method: 'POST', body, token }),
    readPlaylist,
  );
}

/** Deletes a playlist of mine for good. The projects in it stay on Planet. */
export async function deletePlaylist(
  server: ServerCheckService,
  id: string,
  token: string,
): Promise<Answer<true>> {
  const call = { path: '/delete', method: 'POST' as const, body: { playlistId: id }, token };
  return checked(await askPlaylists(server, call), () => true);
}

/** Reports a playlist as unkind or unsafe, with why. */
export async function reportPlaylist(
  server: ServerCheckService,
  report: { playlistId: string; description: string },
): Promise<Answer<true>> {
  const call = { path: '/report', method: 'POST' as const, body: report };
  return checked(await askPlaylists(server, call), () => true);
}

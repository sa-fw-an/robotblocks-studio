import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../server-check/services';
import { findPlanet } from './planet-state';
import { openTask } from './tools/explore-tasks';

/** What a link to the app asks of Planet: the project to open, by its repo, and whether to play it. */
export type PlanetLink = { repoName: string; isPlaying: boolean };

// `repo` is the other name a Planet link may use for `id`.
const LINK_NAMES = ['id', 'repo', 'run'];

// A link typed by hand may say `?ID=` or `run=True`, so names and yes are read in any case.
// The first value of a name counts, as a browser reads a repeated one.
function readNames(search: string): Map<string, string> {
  const values = new Map<string, string>();
  for (const [name, value] of new URLSearchParams(search)) {
    const key = name.toLowerCase();
    if (!values.has(key)) values.set(key, value);
  }
  return values;
}

/** The Planet project a page address asks to open, like `?id=rain-song&run=true`; undefined without one. */
export function readPlanetLink(search: string): PlanetLink | undefined {
  const values = readNames(search);
  const repoName = (values.get('id') ?? values.get('repo') ?? '').trim();
  if (repoName === '') return undefined;
  return { repoName, isPlaying: values.get('run')?.toLowerCase() === 'true' };
}

// Takes the link out of the address bar, so a reload or a plugin turned on later doesn't open it again.
function forgetLink(): void {
  const address = new URL(location.href);
  for (const name of [...address.searchParams.keys()]) {
    if (LINK_NAMES.includes(name.toLowerCase())) address.searchParams.delete(name);
  }
  history.replaceState(history.state, '', address);
}

// A browser plays sound only after a press on the page, so a link that plays asks for one press of Play.
function offerPlay(api: PluginApi): void {
  api.notify('link.pressPlay', {
    action: {
      label: 'link.play',
      act: () => {
        void api.tools.play();
      },
    },
  });
}

/** Opens the Planet project the page's address names, as Explore's Open does, then offers to play it when the link asks. */
export async function openLinkedProject(api: PluginApi): Promise<void> {
  // Plugins also start in Node for tests, where there is no page address to read.
  if (typeof location === 'undefined') return;
  const link = readPlanetLink(location.search);
  if (link === undefined) return;
  forgetLink();
  const server = api.services.get<ServerCheckService>('server-check');
  const parts = { api, server, planet: findPlanet(api) };
  const key = await openTask(parts, { repoName: link.repoName, title: link.repoName });
  if (key !== 'done.opened') {
    api.notify(key, { kind: key.startsWith('problems.') ? 'warning' : 'info' });
    return;
  }
  if (!link.isPlaying) return;
  offerPlay(api);
  // On a later visit Home covers the window as the app opens, so the offer comes again once it closes.
  const stopListening = api.messages.on('app.homeClosed', () => {
    stopListening();
    offerPlay(api);
  });
}

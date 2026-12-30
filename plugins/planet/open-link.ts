import type { PluginApi } from '@rbs/plugin-api';
import type { ServerCheckService } from '../server-check/services';
import { readSession } from './own-projects';
import { NO_ANSWER, NOT_SHARED } from './planet-request';
import { findPlanet } from './planet-state';
import { openTask } from './tools/explore-tasks';
import type { NamedProject } from './tools/explore-tasks';
import type { TaskParts } from './tools/task-parts';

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

/** The link that opens a shared project in this app, like `https://app.example/?id=rain-song`. */
export function linkToProject(repoName: string): string {
  const address = new URL('./', location.href);
  address.searchParams.set('id', repoName);
  return address.href;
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

function partsOf(api: PluginApi): TaskParts {
  const server = api.services.get<ServerCheckService>('server-check');
  return { api, server, planet: findPlanet(api) };
}

function projectAt({ repoName }: PlanetLink): NamedProject {
  return { repoName, title: repoName };
}

// The link is gone from the address by now, so its notification offers another try when that may help.
function tellProblem(api: PluginApi, link: PlanetLink, problem: string): void {
  if (problem === 'problems.notConnected') {
    api.notify('link.notConnected', { kind: 'warning' });
  } else if (problem === NO_ANSWER) {
    const act = () => {
      void openLink(api, link);
    };
    api.notify(problem, { kind: 'warning', action: { label: 'page.tryAgain', act } });
  } else if (problem === NOT_SHARED && readSession(findPlanet(api)) === undefined) {
    // It may still be the person's own.
    const act = () => {
      findPlanet(api).askToSignIn(() => openTask(partsOf(api), projectAt(link)));
    };
    api.notify(problem, { kind: 'warning', action: { label: 'account.signIn', act } });
  } else {
    api.notify(problem, { kind: 'warning' });
  }
}

async function openLink(api: PluginApi, link: PlanetLink): Promise<void> {
  const key = await openTask(partsOf(api), projectAt(link));
  if (key.startsWith('problems.')) {
    tellProblem(api, link, key);
  } else if (key !== 'done.opened') {
    api.notify(key);
  } else if (link.isPlaying) {
    offerPlay(api);
    // On a later visit Home covers the window as the app opens, so the offer comes again once it closes.
    const stopListening = api.messages.on('app.homeClosed', () => {
      stopListening();
      offerPlay(api);
    });
  }
}

/** Opens the Planet project the page's address names, as Explore's Open does, then offers to play it when the link asks. */
export async function openLinkedProject(api: PluginApi): Promise<void> {
  // Plugins also start in Node for tests, where there is no page address to read.
  if (typeof location === 'undefined') return;
  const link = readPlanetLink(location.search);
  if (link === undefined) return;
  forgetLink();
  await openLink(api, link);
}

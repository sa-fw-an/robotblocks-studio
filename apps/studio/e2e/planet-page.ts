import { expect } from '@playwright/test';
import type { Locator, Page, Route } from '@playwright/test';
import { openApp } from './app-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { setServerAddress, turnOnPlugins } from './settings-page';

/** The server address the tests set. Nothing listens there: every call is answered by `fakePlanet`. */
const FAKE_SERVER = 'http://127.0.0.1:8899';

/** A project as Planet's server lists it. */
const RAIN_SONG = {
  repoName: 'rain-song',
  projectName: 'Rain song',
  description: 'Drops on a roof',
  theme: 'loop,calm',
  creatorName: 'Ana',
  likes: 3,
  downloads: 7,
  hasThumbnail: 0,
  visible: 1,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
};

/** One call the fake server got. */
export type PlanetCall = { path: string; method: string; body: unknown };

type Answers = Record<string, unknown>;

const LIST_ANSWERS: Answers = {
  '/allRepos': { data: [RAIN_SONG], meta: { page: 1, limit: 24, total: 1, totalPages: 1 } },
  '/tagManifest': {
    success: true,
    data: { loop: { TagName: 'Loop', IsTagUserAddable: '1', IsDisplayTag: '1', usageCount: 1 } },
  },
  '/openPR': [],
};

function answerOf(route: Route, answers: Answers, calls: PlanetCall[]) {
  const url = new URL(route.request().url());
  const path = url.pathname.replace('/api/github', '');
  const body = route.request().postData();
  calls.push({
    path,
    method: route.request().method(),
    body: body === null ? undefined : JSON.parse(body),
  });
  const answer = answers[path];
  if (answer === undefined) return route.fulfill({ status: 404, json: { error: 'Not found' } });
  return route.fulfill({ json: answer });
}

// The app's connection to the server is an EventSource. A route can't hold a stream open, so the page
// gets a stand-in that says hello with Planet on and stays open. Call before the page opens.
async function fakeConnection(page: Page, features: readonly string[]): Promise<void> {
  await page.addInitScript((offered) => {
    class OpenEventSource extends EventTarget {
      constructor() {
        super();
        queueMicrotask(() => {
          this.dispatchEvent(
            new MessageEvent('hello', { data: JSON.stringify({ features: offered }) }),
          );
        });
      }
      close = (): void => undefined;
    }
    Object.assign(window, { EventSource: OpenEventSource });
  }, features);
}

/** Answers the server's connection, its health and Planet's routes in the page, so no test ever reaches GitHub. Gives back every call. The server offers Planet unless `features` leaves it out. */
export async function fakePlanet(
  page: Page,
  answers: Answers = {},
  features: readonly string[] = ['planet'],
): Promise<PlanetCall[]> {
  const calls: PlanetCall[] = [];
  await fakeConnection(page, features);
  await page.route(`${FAKE_SERVER}/health`, (route) =>
    route.fulfill({ json: { ok: true, features } }),
  );
  await page.route(`${FAKE_SERVER}/api/github/**`, (route) =>
    answerOf(route, { ...LIST_ANSWERS, ...answers }, calls),
  );
  return calls;
}

/** Opens the app with Planet on, at the fake server. */
export async function openWithPlanet(page: Page): Promise<void> {
  await openApp(page);
  await turnOnPlugins(page, ['Planet']);
  await setServerAddress(page, FAKE_SERVER);
}

/** Opens the Planet menu from Planet… in the project menu. */
export async function openPlanetMenu(page: Page): Promise<Locator> {
  await chooseFromProjectMenu(page, 'Planet…');
  return page.getByRole('menu', { name: 'Planet' });
}

/** The Planet page, after closing How it works, which shows the first time Planet opens in each test's fresh browser. */
export async function planetPage(page: Page): Promise<Locator> {
  const tutorial = page.getByRole('dialog', { name: 'How Planet works' });
  await tutorial.getByRole('button', { name: 'Close' }).click();
  await expect(tutorial).toHaveCount(0);
  const planet = page.getByRole('dialog', { name: 'Planet', exact: true });
  await expect(planet).toBeVisible();
  return planet;
}

/** Opens Planet's page from the Planet menu. */
export async function explorePlanet(page: Page): Promise<Locator> {
  const menu = await openPlanetMenu(page);
  await menu.getByRole('menuitem', { name: 'Explore Planet' }).click();
  return planetPage(page);
}

/** Opens Rain song from the Planet page. */
export async function openRainSong(page: Page, planet: Locator): Promise<void> {
  await planet.getByRole('button', { name: /Rain song/ }).click();
  await page.getByRole('button', { name: 'Open', exact: true }).click();
}

/** Tracks the open project from the Planet menu, with this name. */
export async function trackProject(page: Page, name: string): Promise<void> {
  const menu = await openPlanetMenu(page);
  await menu.getByRole('menuitem', { name: 'Track my project…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Track my project' });
  await dialog.getByRole('textbox', { name: 'Name' }).fill(name);
  await expect(dialog.getByText(/the stage|no picture/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Start tracking' }).click();
}

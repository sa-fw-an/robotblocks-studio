import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, test, vi } from 'vitest';
import { getDb } from '../../git-planet/lib/db.ts';
import { githubLocal } from '../../git-planet/lib/github-local.ts';
import { httpError } from '../../git-planet/lib/http-error.ts';
import { repoFolder } from '../../git-planet/lib/local-github-paths.ts';
import { checkOffer } from '../../git-planet/services/offer-limits.ts';
import { fieldOf } from '../../json.ts';
import { shareOnPlanet, useTemporaryLocalGithub } from './local-folder.ts';
import { send, startPlanet } from './planet-server.ts';
import { signedInAs } from './test-accounts.ts';

const folder = useTemporaryLocalGithub();
const HALF_MB = 'x'.repeat(500_000);

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

// Calls a route from a network address of its own.
async function post(
  address: string,
  path: string,
  body: object,
  { caller = '10.0.0.1', username = 'ana' } = {},
) {
  const response = await fetch(`${address}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': caller,
      ...signedInAs(username),
    },
    body: JSON.stringify(body),
  });
  const answer: unknown = await response.json();
  return { status: response.status, body: answer };
}

/** A project, a remix of it, and a way to offer the remix's save from any address. */
async function startWithRemix(repoName: string) {
  const address = await startPlanet({ TRUST_PROXY: 'yes' });
  await post(address, '/create', { repoName, projectData: 'b25l' });
  const mine = { repoName };
  const forked = await post(address, '/fork', { repositoryName: repoName });
  const remix = { repoName: String(fieldOf(forked.body, 'repoName')) };
  const offer = async (save: string, caller?: string) =>
    (
      await post(
        address,
        '/create-pr',
        { forkRepo: remix.repoName, updatedProjectData: save },
        { caller },
      )
    ).status;
  return { address, mine, remix, offer };
}

/** Offers a save to a shared project from a new remix of another person's, from an address of their own. */
async function offerAs(username: string, address: string, repoName: string, save: string) {
  const sender = { username, caller: `10.0.1.${username}` };
  const forked = await post(address, '/fork', { repositoryName: repoName }, sender);
  const forkRepo = String(fieldOf(forked.body, 'repoName'));
  const body = { forkRepo, updatedProjectData: save };
  return (await post(address, '/create-pr', body, sender)).status;
}

async function readOffers(address: string, repoName: string): Promise<unknown[]> {
  const response = await fetch(`${address}/openPR?repo=${repoName}`, {
    headers: signedInAs('ana'),
  });
  const list: unknown = await response.json();
  return Array.isArray(list) ? Array.from<unknown>(list) : [];
}

test('only the owner of a project reads what was offered to it, even when it is shared', async () => {
  const { address, offer } = await startWithRemix('liked-song');
  shareOnPlanet('liked-song');
  await offer('dHdv');
  const read = async (headers: Record<string, string>) =>
    (await fetch(`${address}/openPR?repo=liked-song`, { headers })).status;

  expect(await read({})).toBe(401);
  expect(await read(signedInAs('ben'))).toBe(403);
  expect(await readOffers(address, 'liked-song')).toHaveLength(1);
});

test('someone else cannot read an offer by guessing its branch or the start of its sha', async () => {
  const { address, offer } = await startWithRemix('open-song');
  shareOnPlanet('open-song');
  await offer('dHdv');
  const branches = await githubLocal.listOpenPulls('open-song');
  const branch = String(branches[0]?.head.ref);
  const sha = await githubLocal.getBranchSha('open-song', branch);
  const read = async (version: string) =>
    (await fetch(`${address}/getProjectDataAtCommit?repoName=open-song&sha=${version}`)).status;

  expect(await read('main')).toBe(200);
  expect(await read(branch)).toBe(404);
  expect(await read(sha.slice(0, 4))).toBe(404);
});

test('the list of my projects says how many offers wait, until they are turned down', async () => {
  const { address, mine, offer } = await startWithRemix('wanted-song');
  const listMine = async () => {
    const response = await fetch(`${address}/mine`, { headers: signedInAs('ana') });
    return JSON.stringify(await response.json());
  };
  const row = (offers: number) => `"remixedFrom":"","remixedTitle":"","offers":${String(offers)}`;

  expect(await listMine()).toContain(row(0));
  await offer('dHdv');
  expect(await listMine()).toContain(row(1));
  await post(address, '/closePR', { ...mine, number: 1 });
  expect(await listMine()).toContain(row(0));
});

test('offers from before they were counted are counted once their owner looks at them', async () => {
  const { address, offer } = await startWithRemix('older-song');
  await offer('dHdv');
  getDb().prepare("DELETE FROM open_offers WHERE repoName = 'older-song'").run();

  await readOffers(address, 'older-song');

  const row = getDb().prepare("SELECT offers FROM open_offers WHERE repoName = 'older-song'").get();
  expect(row).toEqual({ offers: 1 });
});

test('one account can make only so many offers in a day, from however many addresses, and more the next day', async () => {
  const { address, offer } = await startWithRemix('popular-song');
  shareOnPlanet('popular-song');

  const statuses = [];
  for (let count = 0; count < 11; count += 1) statuses.push(await offer('dHdv'));

  expect(statuses).toEqual([...Array.from({ length: 10 }, () => 200), 429]);
  expect(await offer('dHdv', '10.0.0.2')).toBe(429);
  expect(await offerAs('ben', address, 'popular-song', 'dHdv')).toBe(200);
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 24 * 60 * 60 * 1000 });
  expect(await offer('dHdv')).toBe(200);
});

test('a project keeps at most 60 offers waiting, and one account may offer it 2 MB in a day', () => {
  const offer = { baseRepo: 'counted-song', username: 'cy', caller: '10.0.0.9', bytes: 800_000 };
  const waiting = Array.from({ length: 60 }, (_item, number) => ({ number, head: { ref: 'x' } }));

  expect(() => {
    checkOffer(offer, waiting);
  }).toThrow('too-many-offers');
  checkOffer(offer, waiting.slice(1));
  checkOffer(offer, []);
  expect(() => {
    checkOffer(offer, []);
  }).toThrow('too-many-offers');
});

test('a second offer from the same remix takes the place of the first', async () => {
  const { address, offer } = await startWithRemix('twice-song');
  shareOnPlanet('twice-song');
  await offer('dHdv');
  await offerAs('ben', address, 'twice-song', 'dHdv');

  expect(await offer('dGhyZWU=')).toBe(200);

  const offers = await readOffers(address, 'twice-song');
  expect(offers.map((each) => fieldOf(each, 'projectData')).sort()).toEqual(['dGhyZWU=', 'dHdv']);
});

test('offers have a small space of their own, and the owner can still save when it is full', async () => {
  const { address, mine, offer } = await startWithRemix('full-song');
  shareOnPlanet('full-song');

  expect(await offer('x'.repeat(1_000_001))).toBe(413);
  for (let count = 0; count < 9; count += 1) {
    expect(await offerAs(`${count}`, address, 'full-song', HALF_MB)).toBe(200);
  }
  expect(await offerAs('9', address, 'full-song', HALF_MB)).toBe(429);
  const edit = { ...mine, projectData: 'bmV3', commitMessage: 'still mine' };
  expect((await send(address, 'PUT', '/edit', edit)).status).toBe(200);
});

test('the owner turns an offer down, and someone else cannot', async () => {
  const { address, mine, offer } = await startWithRemix('picky-song');
  await offer('dHdv');
  const close = (username: string) =>
    post(address, '/closePR', { ...mine, number: 1 }, { username });

  expect((await close('ben')).status).toBe(403);
  expect(await readOffers(address, mine.repoName)).toHaveLength(1);
  expect(await close('ana')).toEqual({ status: 200, body: { success: true } });
  expect(await readOffers(address, mine.repoName)).toEqual([]);
  expect((await close('ana')).status).toBe(404);
});

// Git keeps each branch as a file of its own.
function countBranches(repoName: string): number {
  const heads = join(folder, 'repos', 'local', repoName, 'refs', 'heads');
  return readdirSync(heads).length;
}

test.each(['putFile', 'createPull'] as const)(
  'an offer that fails at %s leaves no branch behind',
  async (step) => {
    const { mine, offer } = await startWithRemix(`failing-${step.toLowerCase()}`);
    vi.spyOn(githubLocal, step).mockRejectedValueOnce(httpError(413, 'project-full'));

    expect(await offer('dHdv')).toBe(413);

    expect(countBranches(mine.repoName)).toBe(1);
  },
);

test('an offer whose branch could not be deleted stays open, so closing it can be tried again', async () => {
  const { address, mine, offer } = await startWithRemix('stuck-song');
  await offer('dHdv');
  const close = async () => (await post(address, '/closePR', { ...mine, number: 1 })).status;
  const { PATH } = process.env;

  vi.stubEnv('PATH', '');
  const failed = await close();
  vi.stubEnv('PATH', PATH);

  expect(failed).toBe(500);
  expect(await readOffers(address, mine.repoName)).toHaveLength(1);
  expect(await close()).toBe(200);
  expect(countBranches(mine.repoName)).toBe(1);
});

test('an offered save of loose parts, from before saves had to be a text, is not opened', async () => {
  const { address, mine } = await startWithRemix('old-song');
  const sha = await githubLocal.getBranchSha(mine.repoName, 'main');
  await githubLocal.createBranch(mine.repoName, 'old', sha);
  const file = await githubLocal.getFile(mine.repoName, 'projectData.json', 'old');
  const base64 = Buffer.from('[{},{}]').toString('base64');
  await githubLocal.putFile(mine.repoName, {
    path: 'projectData.json',
    base64,
    message: 'old',
    branch: 'old',
    sha: file.sha,
  });
  const pull = { title: 'Old', head: 'old', base: 'main', body: '', bytes: 7 };
  await githubLocal.createPull(mine.repoName, pull);

  expect(await readOffers(address, mine.repoName)).toMatchObject([{ projectData: null }]);
});

test('a project takes only so many branches', async () => {
  const { mine } = await startWithRemix('branchy-song');
  const sha = await githubLocal.getBranchSha(mine.repoName, 'main');
  const branch = (name: string) => githubLocal.createBranch(mine.repoName, name, sha);
  // Written straight into git's own folder, since asking for 78 branches one by one takes seconds.
  const branchFiles = join(repoFolder(mine.repoName), 'refs/heads');
  for (let count = 0; count < 78; count += 1) writeFileSync(join(branchFiles, `b${count}`), sha);

  // With main, this is the 80th.
  await branch('last-one');
  await expect(branch('one-more')).rejects.toMatchObject({ status: 413 });
});

test('only two copies with every version are made at once, and the rest are told to try again', async () => {
  const { address, mine } = await startWithRemix('copied-song');
  // The copies that got a turn wait until three others are refused, however slow the computer is.
  let letThemGo = () => {};
  const threeRefused = new Promise<void>((resolve) => {
    letThemGo = resolve;
  });
  const createRepo = githubLocal.createRepo.bind(githubLocal);
  vi.spyOn(githubLocal, 'createRepo').mockImplementation(async (name, description) => {
    await threeRefused;
    return createRepo(name, description);
  });
  let refused = 0;
  const copy = async () => {
    const { status } = await post(address, '/forkHistory', { sourceRepo: mine.repoName });
    if (status === 503) refused += 1;
    if (refused === 3) letThemGo();
    return status;
  };

  const statuses = await Promise.all(Array.from({ length: 5 }, copy));

  expect(statuses.sort()).toEqual([200, 200, 503, 503, 503]);
});

test('an offer says who made it and the title its remix was given, and none while it has only its first name', async () => {
  const { address, mine, remix, offer } = await startWithRemix('titled-song');
  await offer('dHdv');

  expect(await readOffers(address, mine.repoName)).toMatchObject([
    { remixTitle: '', remixMaker: 'ana' },
  ]);
  await post(address, '/publish', { ...remix, projectName: 'Louder' });

  expect(await readOffers(address, mine.repoName)).toMatchObject([{ remixTitle: 'Louder' }]);
});

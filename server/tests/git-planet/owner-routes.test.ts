import { expect, test, vi } from 'vitest';
import { getGitHost } from '../../git-planet/lib/choose-git-host.ts';
import { getDb } from '../../git-planet/lib/db.ts';
import { hashKey } from '../../git-planet/lib/hash.ts';
import { fieldOf } from '../../json.ts';
import { github, makeFakeRepos } from './fake-github.ts';
import { useTemporaryLocalGithub } from './local-folder.ts';
import { send, startPlanet } from './planet-server.ts';

vi.mock('octokit', async () => ({ Octokit: (await import('./fake-github.ts')).FakeOctokit }));
vi.mock('../../git-planet/services/get-token.ts', () => ({
  getInstallationToken: () => Promise.resolve('test-token'),
}));
// Real mode needs every App setting and a key file that exists; this test file stands in for the key.
vi.mock('../../git-planet/config/git-config.ts', () => ({
  config: {
    org: 'test-org',
    appId: '1',
    installationId: '2',
    privateKeyPath: import.meta.filename,
  },
}));
vi.stubEnv('SQLITE_PATH', ':memory:');
useTemporaryLocalGithub();

async function createProject(address: string, repoName: string): Promise<string> {
  const { body } = await send(address, 'POST', '/create', { repoName, projectData: 'c29uZw==' });
  return String(fieldOf(body, 'key'));
}

function visibleOf(repoName: string): unknown {
  return getDb().prepare('SELECT visible FROM projects WHERE repoName = ?').get(repoName)?.visible;
}

async function fileText(repoName: string, path: string): Promise<string> {
  return (await getGitHost().getFile(repoName, path)).text;
}

// Each test runs against the local stand-in, and against a mocked octokit as the real GitHub.
const MODES = ['local', 'real'];

function startIn(mode: string): Promise<string> {
  vi.clearAllMocks();
  vi.stubEnv('GITHUB_MODE', mode);
  github.request.mockImplementation(makeFakeRepos().answer);
  return startPlanet();
}

test.each(MODES)(
  'create makes a hidden project and answers its repo name and owner key (GITHUB_MODE=%s)',
  async (mode) => {
    const address = await startIn(mode);

    const { status, body } = await send(address, 'POST', '/create', {
      repoName: `my song ${mode}`,
      projectData: 'x',
    });

    expect(status).toBe(200);
    expect(body).toMatchObject({ success: true, repository: `my-song-${mode}` });
    expect(visibleOf(`my-song-${mode}`)).toBe(0);
    expect(JSON.parse(await fileText(`my-song-${mode}`, 'metaData.json'))).toHaveProperty(
      'hashedKey',
    );
  },
);

test.each(MODES)('create without projectData answers 400 (GITHUB_MODE=%s)', async (mode) => {
  const address = await startIn(mode);

  const { status } = await send(address, 'POST', '/create', { repoName: 'empty' });

  expect(status).toBe(400);
});

test.each(MODES)(
  'edit with a wrong key answers 403 and changes nothing (GITHUB_MODE=%s)',
  async (mode) => {
    const address = await startIn(mode);
    await createProject(address, `edit-wrong-${mode}`);

    const { status } = await send(address, 'PUT', '/edit', {
      repoName: `edit-wrong-${mode}`,
      key: 'not-the-key',
      projectData: 'bmV3',
      commitMessage: 'Change it',
    });

    expect(status).toBe(403);
    expect(await fileText(`edit-wrong-${mode}`, 'projectData.json')).toBe('"c29uZw=="');
  },
);

test.each(MODES)('edit with the owner key commits the new save (GITHUB_MODE=%s)', async (mode) => {
  const address = await startIn(mode);
  const key = await createProject(address, `edit-right-${mode}`);

  const { status } = await send(address, 'PUT', '/edit', {
    repoName: `edit-right-${mode}`,
    key,
    projectData: 'bmV3',
    commitMessage: 'Change it',
  });

  expect(status).toBe(200);
  expect(await fileText(`edit-right-${mode}`, 'projectData.json')).toBe('"bmV3"');
});

test.each(MODES)(
  'edit of a repo that does not exist answers 404 (GITHUB_MODE=%s)',
  async (mode) => {
    const address = await startIn(mode);

    const { status } = await send(address, 'PUT', '/edit', {
      repoName: 'gone',
      key: 'k',
      commitMessage: 'x',
    });

    expect(status).toBe(404);
  },
);

test.each(MODES)(
  'publish with a wrong key answers 403 and keeps the project hidden (GITHUB_MODE=%s)',
  async (mode) => {
    const address = await startIn(mode);
    await createProject(address, `publish-wrong-${mode}`);

    const { status } = await send(address, 'POST', '/publish', {
      repoName: `publish-wrong-${mode}`,
      key: 'nope',
    });

    expect(status).toBe(403);
    expect(visibleOf(`publish-wrong-${mode}`)).toBe(0);
  },
);

test.each(MODES)(
  'publish with the owner key shows the project, with its new name and tags (GITHUB_MODE=%s)',
  async (mode) => {
    const address = await startIn(mode);
    const key = await createProject(address, `publish-right-${mode}`);

    const { status } = await send(address, 'POST', '/publish', {
      repoName: `publish-right-${mode}`,
      key,
      projectName: 'Rain song',
      tags: ['rain', 'loop'],
    });

    expect(status).toBe(200);
    const { body } = await send(address, 'GET', `/project/publish-right-${mode}`);
    expect(body).toMatchObject({ projectName: 'Rain song', theme: 'rain,loop', visible: 1 });
  },
);

test.each(MODES)('toggleVisibility with a wrong key answers 403 (GITHUB_MODE=%s)', async (mode) => {
  const address = await startIn(mode);
  await createProject(address, `toggle-wrong-${mode}`);

  const { status } = await send(address, 'PUT', '/toggleVisibility', {
    repoName: `toggle-wrong-${mode}`,
    key: 'nope',
    visible: true,
  });

  expect(status).toBe(403);
  expect(visibleOf(`toggle-wrong-${mode}`)).toBe(0);
});

test.each(MODES)(
  'toggleVisibility with the owner key shows and hides the project (GITHUB_MODE=%s)',
  async (mode) => {
    const address = await startIn(mode);
    const repoName = `toggle-right-${mode}`;
    const key = await createProject(address, repoName);

    await send(address, 'PUT', '/toggleVisibility', { repoName, key, visible: true });
    expect(visibleOf(repoName)).toBe(1);
    await send(address, 'PUT', '/toggleVisibility', { repoName, key, visible: false });
    expect(visibleOf(repoName)).toBe(0);
  },
);

test.each(MODES)(
  'fork copies a project into a new hidden repo, with its own key and where it came from (GITHUB_MODE=%s)',
  async (mode) => {
    const address = await startIn(mode);
    await createProject(address, `fork-source-${mode}`);

    const { status, body } = await send(address, 'POST', '/fork', {
      repositoryName: `fork-source-${mode}`,
    });

    expect(status).toBe(200);
    const forkName = String(fieldOf(body, 'repoName'));
    expect(forkName).toMatch(new RegExp(`^fork-fork-source-${mode}-`));
    const meta: unknown = JSON.parse(await fileText(forkName, 'metaData.json'));
    expect(fieldOf(meta, 'forkedFrom')).toMatch(new RegExp(`/fork-source-${mode}$`));
    expect(fieldOf(meta, 'hashedKey')).toBe(hashKey(String(fieldOf(body, 'key'))));
    expect(visibleOf(forkName)).toBe(0);
  },
);

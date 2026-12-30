import { expect, test } from 'vitest';
import { useTemporaryLocalGithub } from './local-folder.ts';
import { send, startPlanet } from './planet-server.ts';

useTemporaryLocalGithub();

test('a message with hidden control characters makes one version, with spaces in their place', async () => {
  const address = await startPlanet();
  await send(address, 'POST', '/create', { repoName: 'song', projectData: 'b25l' });
  const before = (await send(address, 'GET', '/commitHistory?repoName=song')).body as unknown[];

  const { status } = await send(address, 'PUT', '/edit', {
    repoName: 'song',
    projectData: 'dHdv',
    commitMessage: 'Faster\u0000\u001emade-up\u001fname\nand louder',
  });

  expect(status).toBe(200);
  const after = (await send(address, 'GET', '/commitHistory?repoName=song')).body as unknown[];
  expect(after).toHaveLength(before.length + 1);
  expect(after[0]).toMatchObject({ commit: { message: 'Faster  made-up name\nand louder' } });
});

test('looking at the list of versions does not use up the calls that open a version', async () => {
  const address = await startPlanet();
  const callsLeft = async (path: string) =>
    Number((await fetch(`${address}${path}?repoName=song`)).headers.get('ratelimit-remaining'));

  await callsLeft('/commitHistory');

  expect(await callsLeft('/commitHistory')).toBe(2998);
  expect(await callsLeft('/getProjectData')).toBe(2399);
});

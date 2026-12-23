import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, vi } from 'vitest';
import {
  clearReports,
  deleteProject,
  listNewest,
  listReports,
} from '../../git-planet/services/moderate.ts';
import { getDb } from '../../git-planet/lib/db.ts';
import { toPlainText } from '../../git-planet/lib/plain-text.ts';
import { useTemporaryLocalGithub } from './local-folder.ts';
import { send, startPlanet } from './planet-server.ts';

vi.stubEnv('SQLITE_PATH', ':memory:');
const folder = useTemporaryLocalGithub();
const listNames = () => listNewest().map((row) => row.repoName);

test('whoever runs the server sees a report, and can delete the project for good', async () => {
  const address = await startPlanet();
  await send(address, 'POST', '/create', { repoName: 'rude-song', projectData: 'b25l' });
  await send(address, 'POST', '/report', { repoName: 'rude-song', description: 'Rude words' });

  expect(JSON.stringify(listReports())).toContain('Rude words');
  expect(listNames()).toContain('rude-song');

  await deleteProject('rude-song');
  clearReports();

  expect(existsSync(join(folder, 'repos', 'local', 'rude-song'))).toBe(false);
  expect((await send(address, 'GET', '/getProjectData?repoName=rude-song')).status).toBe(500);
  expect(listNames()).not.toContain('rude-song');
  expect(listReports()).toEqual([]);
});

test('deleting takes only the name of a project, never a path', async () => {
  await expect(deleteProject('../issues')).rejects.toThrow('Not Found');
  await expect(deleteProject('no-such-song')).rejects.toThrow('Not Found');
});

test('a project from before with a name no folder can have can still be deleted', async () => {
  getDb().prepare("INSERT INTO projects (repoName, projectName) VALUES ('..', 'Rude')").run();

  await deleteProject('..');

  expect(listNames()).not.toContain('..');
});

test("a stranger's words are shown in the terminal with hidden codes written out", () => {
  const words = 'Añu ❤ 名\u001b[2J\u009b2J\u202eevil\u200b\u{e0041}\n';

  const line = toPlainText({ words });

  expect(line).toContain('Añu ❤ 名');
  expect(line).toContain('\\u009b2J\\u202eevil\\u200b\\udb40\\udc41');
  expect(line).not.toMatch(/\p{C}/u);
  expect(JSON.parse(line)).toEqual({ words });
});

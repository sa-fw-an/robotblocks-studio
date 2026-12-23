import { randomUUID } from 'node:crypto';
import { fieldOf } from '../../json.ts';
import { getGitHost } from '../lib/choose-git-host.ts';
import type { GitHost } from '../lib/git-host.ts';
import { statusOf } from '../lib/http-error.ts';
import { sanitizeTopics } from '../lib/sanitize-topics.ts';
import { orUndoRepo } from './undo-new-repo.ts';

type RepoFileToWrite = { path: string; base64: string };

const NAME_TAKEN_STATUS = 422;

function hasNameTakenMessage(value: unknown): boolean {
  const message = fieldOf(value, 'message');
  return typeof message === 'string' && message.includes('name already exists');
}

// GitHub answers 422 with "name already exists" when the org already has a repo by that name.
function isNameTaken(error: unknown): boolean {
  if (statusOf(error) !== NAME_TAKEN_STATUS) return false;
  const errors = fieldOf(fieldOf(fieldOf(error, 'response'), 'data'), 'errors');
  if (Array.isArray(errors)) return errors.some(hasNameTakenMessage);
  return hasNameTakenMessage(error);
}

// A taken name gets a random ending, so two projects with the same title both get a repo.
async function makeRepoWithFreeName(host: GitHost, name: string, description: string) {
  try {
    return await host.createRepo(name, description);
  } catch (error) {
    if (!isNameTaken(error)) throw error;
    return host.createRepo(`${name}-${randomUUID()}`, description);
  }
}

function listFiles(projectData: unknown, metaData: unknown, thumbnail?: string) {
  const toBase64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64');
  const files: RepoFileToWrite[] = [
    { path: 'projectData.json', base64: toBase64(projectData) },
    { path: 'metaData.json', base64: toBase64(metaData) },
  ];
  if (thumbnail !== undefined) files.push({ path: 'thumbnail.png', base64: thumbnail });
  return files;
}

/** Makes a public project repo with its save, metadata, picture and topics, and gives back its address. */
export async function createRepo(
  repoName: string,
  projectData: string,
  metaData: unknown,
  details: { description: string; theme: string; thumbnail?: string },
): Promise<string> {
  const host = getGitHost();
  const repo = await makeRepoWithFreeName(host, repoName, details.description);
  const files = listFiles(projectData, metaData, details.thumbnail);
  return orUndoRepo(repo.name, async () => {
    // One after the other, so when one fails no other is still being written.
    for (const file of files) {
      await host.putFile(repo.name, { ...file, message: `Add ${file.path}` });
    }
    await host.setTopics(repo.name, sanitizeTopics(details.theme.split(',')));
    return repo.htmlUrl;
  });
}

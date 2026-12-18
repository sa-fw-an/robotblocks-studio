import { getGitHost } from '../lib/choose-git-host.ts';
import { getRepoJson } from '../lib/repo-file.ts';

// projectData.json holds the save as a JSON string, or, in an older repo, the project itself, encoded here the same way.
/** A project's save from its projectData.json, as base64 of its URI-encoded text, ready for the app to decode. */
export async function getProjectData(repoName: string): Promise<string> {
  const parsed = await getRepoJson(getGitHost(), repoName, 'projectData.json');
  if (typeof parsed === 'string') return parsed;
  return Buffer.from(encodeURIComponent(JSON.stringify(parsed))).toString('base64');
}

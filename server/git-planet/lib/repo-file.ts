import type { GitHost } from './git-host.ts';

/** Reads one JSON file of a project repo, like `metaData.json`, at `ref` or at the newest commit. */
export async function getRepoJson(
  host: GitHost,
  repo: string,
  path: string,
  ref?: string,
): Promise<unknown> {
  const file = await host.getFile(repo, path, ref);
  return JSON.parse(file.text);
}

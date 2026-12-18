/** The last part of a repo's address, like `my-song` from `https://github.com/org/my-song` or `.../my-song.git`. */
export function getRepoName(repoUrl: string): string {
  return (repoUrl.split('/').at(-1) ?? '').replace(/\.git$/, '');
}

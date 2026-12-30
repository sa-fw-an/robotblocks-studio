/** One file of a project repo: its content as base64, the same as text, and its sha. */
export type RepoFile = { base64: string; text: string; sha: string };

/** A file to commit to a repo. `sha` is the sha of the file it replaces; `branch` is `main` when left out. */
export type FileToPut = {
  path: string;
  base64: string;
  message: string;
  sha?: string;
  branch?: string;
};

/** A new branch, as GitHub answers it. */
export type NewBranch = { ref: string; object: { sha: string }; url: string };

/** An open pull request, as GitHub lists it. Planet reads only these; the rest goes to the app as it is. `bytes`,
 * the size of the save it offers, is known only for one kept on this computer. */
export type PullRequest = {
  number: number;
  head: { ref: string };
  body?: string | null;
  bytes?: number;
};

/** An issue to open for a report. `about` is the project reported, and `sentBy` a mark that is the same when one
 * caller reports one project again. Only the list on this computer keeps those two. */
export type NewIssue = {
  title: string;
  body: string;
  labels: string[];
  about: string;
  sentBy: string;
};

/** A pull request to open, with the size of the save it offers. */
export type NewPull = { title: string; head: string; base: string; body: string; bytes: number };

/** Where `git push` sends a fork with history, and the environment that lets it in. */
type PushAccess = { url: string; env: NodeJS.ProcessEnv };

/** Every GitHub call Planet makes. `github-real.ts` calls GitHub; `github-local.ts` keeps repos on this computer.
 * A missing repo or file throws an error with `status` 404, like GitHub's client does. */
export type GitHost = {
  createRepo(name: string, description: string): Promise<{ name: string; htmlUrl: string }>;
  /** Deletes a repo for good. One that is gone already is fine. */
  deleteRepo(repo: string): Promise<void>;
  getDescription(repo: string): Promise<string>;
  setTopics(repo: string, names: string[]): Promise<void>;
  getFile(repo: string, path: string, ref?: string): Promise<RepoFile>;
  /** The sha of a file, for replacing it. The file itself is not read. */
  getFileSha(repo: string, path: string, ref?: string): Promise<string>;
  /** The size of a project's save, without reading it. */
  saveBytes(repo: string, ref?: string): Promise<number>;
  /** Commits the file, and gives back the commit's sha. */
  putFile(repo: string, file: FileToPut): Promise<string>;
  listCommits(repo: string): Promise<unknown[]>;
  getBranchSha(repo: string, branch: string): Promise<string>;
  createBranch(repo: string, branch: string, sha: string): Promise<NewBranch>;
  deleteBranch(repo: string, branch: string): Promise<void>;
  listOpenPulls(repo: string): Promise<PullRequest[]>;
  createPull(repo: string, pull: NewPull): Promise<{ html_url: string }>;
  /** Closes an open pull request without taking it, and deletes its branch. */
  closePull(repo: string, number: number): Promise<void>;
  downloadZip(repo: string): Promise<Buffer>;
  createIssue(repo: string, issue: NewIssue): Promise<void>;
  repoUrl(repo: string): string;
  cloneUrl(repo: string): string;
  pushAccess(repo: string): Promise<PushAccess>;
  // The bytes a repo takes on this computer, and measuring it again after a push. GitHub's own take none.
  sizeOf(repo: string): number;
  noteSize(repo: string): void;
};

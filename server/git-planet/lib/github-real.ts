import type { Octokit } from 'octokit';
import { fieldOf } from '../../json.ts';
import { config } from '../config/git-config.ts';
import { getInstallationToken } from '../services/get-token.ts';
import type { FileToPut, GitHost, RepoFile } from './git-host.ts';
import { PAGE_SIZE, fitDescription, fitName, fitTopics, readPages } from './github-limits.ts';
import { httpError, statusOf } from './http-error.ts';
import { getAuthenticatedOctokit } from './octokit.ts';
import { gitEnvironment } from './run-git.ts';
import { inTurn } from './turns.ts';

const API_VERSION = { 'X-GitHub-Api-Version': '2022-11-28' };

// The list of a repo's files has the sha and size of each, and nothing of what is in them.
async function findFile(repo: string, path: string, ref?: string) {
  const octokit = await getAuthenticatedOctokit();
  const { data } = await octokit.request('GET /repos/{owner}/{repo}/contents/{path}', {
    owner: config.org,
    repo,
    path: '',
    ...(ref === undefined ? {} : { ref }),
    headers: API_VERSION,
  });
  const file = Array.isArray(data) ? data.find((entry) => entry.path === path) : undefined;
  if (file === undefined) throw httpError(404, 'Not Found');
  return file;
}

// The contents API leaves a file over 1 MB empty; the blobs API gives up to 100 MB.
async function readBlob(octokit: Octokit, repo: string, sha: string): Promise<string> {
  const { data } = await octokit.request('GET /repos/{owner}/{repo}/git/blobs/{file_sha}', {
    owner: config.org,
    repo,
    file_sha: sha,
    headers: API_VERSION,
  });
  return data.content;
}

async function getFile(
  octokit: Octokit,
  repo: string,
  path: string,
  ref?: string,
): Promise<RepoFile> {
  const { data } = await octokit.request('GET /repos/{owner}/{repo}/contents/{path}', {
    owner: config.org,
    repo,
    path,
    ...(ref === undefined ? {} : { ref }),
    // The usual kind of answer is only for files up to 1 MB.
    headers: { ...API_VERSION, accept: 'application/vnd.github.object+json' },
  });
  // The contents API also answers for folders and links; a project's files are always plain files.
  if (Array.isArray(data) || data.type !== 'file') throw new Error(`${path} is not a file`);
  const content = data.encoding === 'none' ? await readBlob(octokit, repo, data.sha) : data.content;
  // GitHub breaks long base64 into lines.
  const base64 = content.replace(/\n/g, '');
  return { base64, text: Buffer.from(base64, 'base64').toString(), sha: data.sha };
}

async function putFile(octokit: Octokit, repo: string, file: FileToPut): Promise<string> {
  const { data } = await octokit.request('PUT /repos/{owner}/{repo}/contents/{path}', {
    owner: config.org,
    repo,
    path: file.path,
    message: file.message,
    content: file.base64,
    ...(file.sha === undefined ? {} : { sha: file.sha }),
    ...(file.branch === undefined ? {} : { branch: file.branch }),
    headers: API_VERSION,
  });
  return data.commit.sha ?? '';
}

// A branch that is gone already is fine.
async function deleteBranch(octokit: Octokit, repo: string, branch: string): Promise<void> {
  try {
    await octokit.request('DELETE /repos/{owner}/{repo}/git/refs/{ref}', {
      owner: config.org,
      repo,
      ref: `heads/${branch}`,
      headers: API_VERSION,
    });
  } catch (error) {
    if (!String(error).includes('Reference does not exist')) throw error;
  }
}

async function deleteRepo(repo: string): Promise<void> {
  const octokit = await getAuthenticatedOctokit();
  try {
    const answer: { status: number } = await octokit.request('DELETE /repos/{owner}/{repo}', {
      owner: config.org,
      repo,
      headers: API_VERSION,
      // GitHub sends on the name of a repo that was moved. Following it would delete a repo by another name.
      request: { redirect: 'manual' },
    });
    if (answer.status !== 204) throw new Error(`${repo} was not deleted: it was moved`);
  } catch (error) {
    if (statusOf(error) !== 404) throw error;
  }
}

// On GitHub anyone may open a pull request from a repo of their own. Its branch, often `main`, is not one of ours.
function isOffer({ head, base }: { head: { repo: unknown }; base: { repo: unknown } }): boolean {
  return fieldOf(head.repo, 'id') === fieldOf(base.repo, 'id');
}

// The installation token travels in git's settings through the environment, never in the command line,
// where another program on this computer could read it.
async function pushAccess(repo: string) {
  const basic = Buffer.from(`x-access-token:${await getInstallationToken()}`).toString('base64');
  const env = gitEnvironment({
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: 'http.https://github.com/.extraheader',
    GIT_CONFIG_VALUE_0: `AUTHORIZATION: basic ${basic}`,
  });
  return { url: `https://github.com/${config.org}/${repo}.git`, env };
}

/** Calls the real GitHub, as the Planet GitHub App, and answers the way `github-local.ts` does. */
export const githubReal: GitHost = {
  async createRepo(name, description) {
    const octokit = await getAuthenticatedOctokit();
    const { data } = await octokit.request('POST /orgs/{org}/repos', {
      org: config.org,
      name: fitName(name),
      description: fitDescription(description),
      private: false,
      // Planet uses none of these, and strangers could write there with nobody looking.
      has_issues: false,
      has_projects: false,
      has_wiki: false,
      headers: API_VERSION,
    });
    return { name: data.name, htmlUrl: data.html_url };
  },
  deleteRepo,
  async getDescription(repo) {
    const octokit = await getAuthenticatedOctokit();
    const { data } = await octokit.request('GET /repos/{owner}/{repo}', {
      owner: config.org,
      repo,
    });
    return data.description ?? '';
  },
  async setTopics(repo, names) {
    const octokit = await getAuthenticatedOctokit();
    await octokit.request('PUT /repos/{owner}/{repo}/topics', {
      owner: config.org,
      repo,
      names: fitTopics(names),
      headers: API_VERSION,
    });
  },
  async getFile(repo, path, ref) {
    return getFile(await getAuthenticatedOctokit(), repo, path, ref);
  },
  async getFileSha(repo, path, ref) {
    return (await findFile(repo, path, ref)).sha;
  },
  async saveBytes(repo, ref) {
    return (await findFile(repo, 'projectData.json', ref)).size;
  },
  async putFile(repo, file) {
    // GitHub refuses two changes to one repo at the same time.
    return inTurn(`files of ${repo}`, async () =>
      putFile(await getAuthenticatedOctokit(), repo, file),
    );
  },
  async listCommits(repo) {
    const octokit = await getAuthenticatedOctokit();
    return readPages(async (page) => {
      const { data } = await octokit.request('GET /repos/{owner}/{repo}/commits', {
        owner: config.org,
        repo,
        per_page: PAGE_SIZE,
        page,
        headers: API_VERSION,
      });
      return data;
    });
  },
  async getBranchSha(repo, branch) {
    const octokit = await getAuthenticatedOctokit();
    const { data } = await octokit.request('GET /repos/{owner}/{repo}/git/ref/{ref}', {
      owner: config.org,
      repo,
      ref: `heads/${branch}`,
    });
    return data.object.sha;
  },
  async createBranch(repo, branch, sha) {
    const octokit = await getAuthenticatedOctokit();
    const { data } = await octokit.request('POST /repos/{owner}/{repo}/git/refs', {
      owner: config.org,
      repo,
      ref: `refs/heads/${branch}`,
      sha,
    });
    return data;
  },
  async deleteBranch(repo, branch) {
    await deleteBranch(await getAuthenticatedOctokit(), repo, branch);
  },
  async listOpenPulls(repo) {
    const octokit = await getAuthenticatedOctokit();
    const pulls = await readPages(async (page) => {
      const { data } = await octokit.request('GET /repos/{owner}/{repo}/pulls', {
        owner: config.org,
        repo,
        state: 'open',
        per_page: PAGE_SIZE,
        page,
      });
      return data;
    });
    return pulls.filter(isOffer);
  },
  async createPull(repo, { title, head, base, body }) {
    const octokit = await getAuthenticatedOctokit();
    const { data } = await octokit.request('POST /repos/{owner}/{repo}/pulls', {
      owner: config.org,
      repo,
      title,
      head,
      base,
      body,
    });
    return data;
  },
  async closePull(repo, number) {
    const octokit = await getAuthenticatedOctokit();
    const { data } = await octokit.request('PATCH /repos/{owner}/{repo}/pulls/{pull_number}', {
      owner: config.org,
      repo,
      pull_number: number,
      state: 'closed',
      headers: API_VERSION,
    });
    if (isOffer(data)) await deleteBranch(octokit, repo, data.head.ref);
  },
  async downloadZip(repo) {
    const octokit = await getAuthenticatedOctokit();
    const response = await octokit.rest.repos.downloadZipballArchive({
      owner: config.org,
      repo,
      ref: 'main',
    });
    if (!(response.data instanceof ArrayBuffer)) throw new Error('GitHub sent no zip file');
    return Buffer.from(response.data);
  },
  async createIssue(repo, { title, body, labels }) {
    const octokit = await getAuthenticatedOctokit();
    await octokit.rest.issues.create({
      owner: config.org,
      repo,
      title,
      // With an invisible space after it, an @name in a stranger's words calls nobody.
      body: body.replaceAll('@', '@\u200b'),
      labels,
    });
  },
  repoUrl(repo) {
    return `https://github.com/${config.org}/${repo}`;
  },
  cloneUrl(repo) {
    return `https://github.com/${config.org}/${repo}.git`;
  },
  pushAccess,
  sizeOf: () => 0,
  noteSize: () => undefined,
};

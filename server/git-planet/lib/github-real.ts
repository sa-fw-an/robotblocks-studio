import type { Octokit } from 'octokit';
import { config } from '../config/git-config.ts';
import { getInstallationToken } from '../services/get-token.ts';
import type { FileToPut, GitHost, RepoFile } from './git-host.ts';
import { getAuthenticatedOctokit } from './octokit.ts';
import { gitEnvironment } from './run-git.ts';

const API_VERSION = { 'X-GitHub-Api-Version': '2022-11-28' };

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
    headers: API_VERSION,
  });
  // The contents API also answers for folders and links; a project's files are always plain files.
  if (Array.isArray(data) || data.type !== 'file') throw new Error(`${path} is not a file`);
  // GitHub breaks long base64 into lines.
  const base64 = data.content.replace(/\n/g, '');
  return { base64, text: Buffer.from(base64, 'base64').toString(), sha: data.sha };
}

async function putFile(octokit: Octokit, repo: string, file: FileToPut): Promise<void> {
  await octokit.request('PUT /repos/{owner}/{repo}/contents/{path}', {
    owner: config.org,
    repo,
    path: file.path,
    message: file.message,
    content: file.base64,
    ...(file.sha === undefined ? {} : { sha: file.sha }),
    ...(file.branch === undefined ? {} : { branch: file.branch }),
    headers: API_VERSION,
  });
}

async function deleteBranch(octokit: Octokit, repo: string, branch: string): Promise<void> {
  await octokit.request('DELETE /repos/{owner}/{repo}/git/refs/{ref}', {
    owner: config.org,
    repo,
    ref: `heads/${branch}`,
    headers: API_VERSION,
  });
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

/** Calls the real GitHub, as the Planet GitHub App, with a fresh installation token each call. */
export const githubReal: GitHost = {
  async createRepo(name, description) {
    const octokit = await getAuthenticatedOctokit();
    const { data } = await octokit.request('POST /orgs/{org}/repos', {
      org: config.org,
      name,
      description,
      private: false,
      has_issues: true,
      has_projects: true,
      has_wiki: true,
      headers: API_VERSION,
    });
    return { name: data.name, htmlUrl: data.html_url };
  },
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
      names,
      headers: API_VERSION,
    });
  },
  async getFile(repo, path, ref) {
    return getFile(await getAuthenticatedOctokit(), repo, path, ref);
  },
  async getFileSha(repo, path, ref) {
    return (await getFile(await getAuthenticatedOctokit(), repo, path, ref)).sha;
  },
  saveBytes: () => Promise.resolve(Infinity),
  async putFile(repo, file) {
    await putFile(await getAuthenticatedOctokit(), repo, file);
  },
  async listCommits(repo) {
    const octokit = await getAuthenticatedOctokit();
    const response = await octokit.request('GET /repos/{owner}/{repo}/commits', {
      owner: config.org,
      repo,
      headers: API_VERSION,
    });
    return response.data;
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
    const { data } = await octokit.request('GET /repos/{owner}/{repo}/pulls', {
      owner: config.org,
      repo,
      state: 'open',
    });
    return data;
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
    await deleteBranch(octokit, repo, data.head.ref);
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
    await octokit.rest.issues.create({ owner: config.org, repo, title, body, labels });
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

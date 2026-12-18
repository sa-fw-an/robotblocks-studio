import { vi } from 'vitest';
import { fieldOf } from '../../json.ts';

/** The GitHub calls Planet makes, as mocks a test can set and check. No test ever reaches the real GitHub. */
export const github = {
  request: vi.fn(),
  downloadZipballArchive: vi.fn(),
  createIssue: vi.fn(),
};

/** Stands in for the `octokit` package's client: `vi.mock('octokit', ...)` gives it to Planet. */
export class FakeOctokit {
  request = github.request;
  rest = {
    repos: { downloadZipballArchive: github.downloadZipballArchive },
    issues: { create: github.createIssue },
  };
}

/** The error GitHub's client throws for a missing repo or file. */
export function notFound(): Error {
  return Object.assign(new Error('Not Found'), { status: 404 });
}

/** What the contents API answers for a file holding `value` as JSON. */
export function fileAnswer(value: unknown, sha = 'file-sha') {
  const content = Buffer.from(JSON.stringify(value)).toString('base64');
  return { data: { type: 'file', content, sha } };
}

function text(params: unknown, name: string): string {
  return String(fieldOf(params, name));
}

/** A tiny GitHub that keeps the repos and files Planet makes, for route tests. Hand `answer` to `github.request`. */
export function makeFakeRepos() {
  const files = new Map<string, string>();
  const answer = (route: string, params: unknown) => {
    const where = `${text(params, 'repo')}/${text(params, 'path')}`;
    if (route === 'POST /orgs/{org}/repos') {
      const name = text(params, 'name');
      return Promise.resolve({ data: { name, html_url: `https://github.com/test-org/${name}` } });
    }
    if (route === 'PUT /repos/{owner}/{repo}/contents/{path}') {
      files.set(where, Buffer.from(text(params, 'content'), 'base64').toString());
      return Promise.resolve({ data: {} });
    }
    if (route === 'GET /repos/{owner}/{repo}/contents/{path}') {
      const file = files.get(where);
      if (file === undefined) return Promise.reject(notFound());
      return Promise.resolve(fileAnswer(JSON.parse(file)));
    }
    return Promise.resolve({ data: {} });
  };
  return { files, answer };
}

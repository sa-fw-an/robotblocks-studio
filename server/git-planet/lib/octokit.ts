import type { Octokit } from 'octokit';
import { getInstallationToken } from '../services/get-token.ts';
import { makeGitHubClient } from './github-client.ts';

/** A GitHub client that acts as the Planet GitHub App. Make one for each piece of work: it stops after 30 seconds. */
export async function getAuthenticatedOctokit(): Promise<Octokit> {
  return makeGitHubClient(await getInstallationToken());
}

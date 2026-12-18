import { Octokit } from 'octokit';
import { getInstallationToken } from '../services/get-token.ts';

/** A GitHub client that acts as the Planet GitHub App, with a fresh installation token. */
export async function getAuthenticatedOctokit(): Promise<Octokit> {
  const token = await getInstallationToken();
  return new Octokit({ auth: token });
}

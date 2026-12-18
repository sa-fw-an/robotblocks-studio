import { config } from '../config/git-config.ts';
import { fieldOf } from '../../json.ts';
import { generateAppJWT } from '../lib/generate-jwt.ts';

// An installation token lasts an hour. A new one per call costs little next to the GitHub call that follows.
/** A short-lived GitHub App installation token, which lets Planet act in its organisation. */
export async function getInstallationToken(): Promise<string> {
  const response = await fetch(
    `https://api.github.com/app/installations/${config.installationId}/access_tokens`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${generateAppJWT()}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    },
  );
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Failed to get Installation Access Token: ${response.status} ${body}`);
  }
  const token = fieldOf(await response.json(), 'token');
  if (typeof token !== 'string') throw new Error('Installation token not found in response');
  return token;
}

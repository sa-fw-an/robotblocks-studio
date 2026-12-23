import { config } from '../config/git-config.ts';
import { generateAppJWT } from '../lib/generate-jwt.ts';
import { makeGitHubClient } from '../lib/github-client.ts';

// Work that starts with the kept token has this long to end before GitHub stops taking it.
const RENEW_BEFORE_END_MS = 5 * 60 * 1000;

const kept: { token: string; renewAt: number; coming?: Promise<string> } = {
  token: '',
  renewAt: 0,
};

async function fetchToken(): Promise<string> {
  const { data } = await makeGitHubClient(generateAppJWT()).request(
    'POST /app/installations/{installation_id}/access_tokens',
    { installation_id: Number(config.installationId) },
  );
  kept.token = data.token;
  kept.renewAt = Date.parse(data.expires_at) - RENEW_BEFORE_END_MS;
  return data.token;
}

/** The GitHub App's installation token, which lets Planet act in its organisation. It lasts an hour, and is kept until
 * shortly before that. */
export async function getInstallationToken(): Promise<string> {
  if (Date.now() < kept.renewAt) return kept.token;
  // Calls that come at the same time wait for the same new token.
  kept.coming ??= fetchToken().finally(() => {
    kept.coming = undefined;
  });
  return kept.coming;
}

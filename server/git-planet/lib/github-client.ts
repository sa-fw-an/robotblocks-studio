import { Octokit } from 'octokit';
import { fieldOf } from '../../json.ts';
import { httpError, statusOf } from './http-error.ts';
import { logError } from './log-error.ts';

// The app stops waiting for an answer after this long too.
const LONGEST_CALL_MS = 30_000;

// GitHub answers 403 for a rate limit as well as for something not allowed. Only the first gets better by waiting.
function isRateLimit(error: unknown): boolean {
  const headers = fieldOf(fieldOf(error, 'response'), 'headers');
  return (
    fieldOf(headers, 'x-ratelimit-remaining') === '0' ||
    fieldOf(headers, 'retry-after') !== undefined ||
    /secondary rate limit/i.test(String(error))
  );
}

// The client gives a call that never reached GitHub, or took too long, the status 500.
function isBusy(error: unknown): boolean {
  const status = statusOf(error) ?? 0;
  return status === 429 || status >= 500 || (status === 403 && isRateLimit(error));
}

/** A GitHub client that signs in with `auth`. A rate limit or an outage of GitHub fails with 503 `busy`. */
export function makeGitHubClient(auth: string): Octokit {
  const octokit = new Octokit({
    auth,
    // On its own the client would try again, and wait up to an hour for a limit to end, with someone waiting.
    retry: { enabled: false },
    throttle: { onRateLimit: () => false, onSecondaryRateLimit: () => false },
    request: { signal: AbortSignal.timeout(LONGEST_CALL_MS) },
  });
  octokit.hook.error('request', (error) => {
    if (!isBusy(error)) throw error;
    logError('GitHub', error);
    throw httpError(503, 'busy');
  });
  return octokit;
}

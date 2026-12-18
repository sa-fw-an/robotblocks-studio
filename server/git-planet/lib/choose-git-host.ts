import { existsSync } from 'node:fs';
import { config } from '../config/git-config.ts';
import type { GitHost } from './git-host.ts';
import { githubLocal } from './github-local.ts';
import { githubReal } from './github-real.ts';
import { localGithubDir } from './local-github-paths.ts';

/** Which GitHub Planet uses: the real one, or the stand-in on this computer. */
export type GitHostMode = 'real' | 'local';

function hasCredentials(): boolean {
  return (
    config.appId !== '' &&
    config.installationId !== '' &&
    config.org !== '' &&
    existsSync(config.privateKeyPath)
  );
}

// Nothing reaches the real GitHub by mistake: it takes GITHUB_MODE=real and every App setting.
/** `real` only when GITHUB_MODE is `real` and the GitHub App's settings and key are all there; otherwise `local`. */
export function gitHostMode(): GitHostMode {
  return process.env.GITHUB_MODE === 'real' && hasCredentials() ? 'real' : 'local';
}

/** The GitHub Planet calls, chosen by `gitHostMode`. */
export function getGitHost(): GitHost {
  return gitHostMode() === 'real' ? githubReal : githubLocal;
}

/** Writes to the server's log which GitHub Planet uses. */
export function announceGitHostMode(): void {
  if (gitHostMode() === 'real') {
    process.stderr.write(`Planet uses GitHub, in the organisation ${config.org}.\n`);
    return;
  }
  const why =
    process.env.GITHUB_MODE === 'real'
      ? ' (GITHUB_MODE is real, but a GitHub App setting or its key is missing)'
      : '';
  process.stderr.write(
    `Planet uses the local stand-in for GitHub in ${localGithubDir()}${why}. Nothing is published.\n`,
  );
}

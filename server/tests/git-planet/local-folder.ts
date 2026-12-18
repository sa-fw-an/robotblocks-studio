import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, vi } from 'vitest';

/** Points the local stand-in for GitHub at a new temporary folder, removed after the test file. */
export function useTemporaryLocalGithub(): string {
  const folder = mkdtempSync(join(tmpdir(), 'planet-local-github-'));
  vi.stubEnv('LOCAL_GITHUB_DIR', folder);
  afterAll(() => {
    rmSync(folder, { recursive: true, force: true });
  });
  return folder;
}

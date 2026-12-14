import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const COMMIT_TYPES = ['feat', 'fix', 'docs', 'test', 'refactor', 'build', 'ci', 'chore'];
const FIXED_SCOPES = ['repo', 'docs', 'ci', 'deps', 'server'];
const PACKAGE_FOLDERS = ['apps', 'base', 'plugins'];
const MAX_HEADER_LENGTH = 72;

// Each package folder is a scope, so a new plugin gets its scope by existing.
function listPackageNames() {
  const folderPaths = PACKAGE_FOLDERS.map((folder) => join(import.meta.dirname, folder));
  return folderPaths
    .filter((path) => existsSync(path))
    .flatMap((path) =>
      readdirSync(path, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name),
    );
}

export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [2, 'always', COMMIT_TYPES],
    'scope-enum': [2, 'always', [...FIXED_SCOPES, ...listPackageNames()]],
    'scope-empty': [2, 'never'],
    'header-max-length': [2, 'always', MAX_HEADER_LENGTH],
  },
};

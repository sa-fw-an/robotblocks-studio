// hashedKey is a secret, and searchKeywords is only for the search index, so neither is ever sent.
/** The columns of a project that anyone may see. */
export const PUBLIC_PROJECT_COLUMNS = [
  'repoName',
  'projectName',
  'description',
  'theme',
  'creatorName',
  'createdAt',
  'updatedAt',
  'likes',
  'downloads',
  'hasThumbnail',
  'visible',
];

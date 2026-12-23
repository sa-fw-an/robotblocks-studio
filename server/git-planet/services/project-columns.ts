// hashedKey is a secret, and searchKeywords is only for the search index, so neither is ever sent.
// `maker` is the username of the account that owns it, or null for a project nobody claimed yet.
const MAKER = `(
  SELECT username FROM project_owners JOIN accounts ON accounts.id = accountId
  WHERE project_owners.repoName = projects.repoName
) AS maker`;
/** The columns of a project that anyone may see, for a SELECT from `projects`. */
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
]
  .map((column) => `projects.${column}`)
  .concat(MAKER)
  .join(', ');

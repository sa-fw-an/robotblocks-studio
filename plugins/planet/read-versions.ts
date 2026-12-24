import { fieldsOf, listOf, textOr } from './read-fields';

/** One saved version of a project, a commit: its sha, its message, and when it was saved as an ISO time. */
export type Version = { sha: string; message: string; created: string };

/** A change someone offered to a project, a pull request: its number, the title of the remix it comes from ('' when
 * unknown), who and when, and its save text. */
export type Offer = { number: number; title: string; maker: string; created: string; save: string };

/** What a remix gives back: its new repo and its save text. */
export type Remixed = { repoName: string; save: string };

// The first commits only add the project's files: they are where it started.
const FIRST_FILES = /^add (metadata|projectdata|thumbnail)\.(json|png)$/i;

/** True for a version that only added the project's first files, the start of its history. */
export function isStart(version: Version): boolean {
  return FIRST_FILES.test(version.message.trim());
}

// Sharing saves the project's new picture as a commit of its own, and a remix with its history starts with one that
// says where it came from. The project in them has not changed.
const SAME_PROJECT = /^update (thumbnail\.png|metadata\.json for the new copy)$/i;

/** True for a version that changed only the files beside the project, which Time travel leaves out. */
export function isSameProject(version: Version): boolean {
  return SAME_PROJECT.test(version.message.trim());
}

// A commit as GitHub lists it: `{ sha, commit: { message, author: { date } } }`.
function readCommit(value: unknown): Version | undefined {
  const fields = fieldsOf(value);
  const commit = fieldsOf(fields?.commit);
  if (fields === undefined || typeof fields.sha !== 'string' || commit === undefined) {
    return undefined;
  }
  const author = fieldsOf(commit.author);
  return {
    sha: fields.sha,
    message: textOr(commit.message, ''),
    created: textOr(author?.date, ''),
  };
}

/** The versions from `/commitHistory`, newest first, as GitHub lists them. */
export function readCommits(value: unknown): Version[] | undefined {
  return Array.isArray(value) ? listOf(value, readCommit) : undefined;
}

function readOffer(value: unknown): Offer | undefined {
  const fields = fieldsOf(value);
  const pr = fieldsOf(fields?.pr);
  if (
    pr === undefined ||
    typeof pr.number !== 'number' ||
    typeof fields?.projectData !== 'string'
  ) {
    return undefined;
  }
  return {
    number: pr.number,
    title: textOr(fields.remixTitle, ''),
    maker: textOr(fields.remixMaker, ''),
    created: textOr(pr.created_at, ''),
    save: fields.projectData,
  };
}

/** The open offers from `/openPR`. One whose save can't be read is left out. */
export function readOffers(value: unknown): Offer[] | undefined {
  return Array.isArray(value) ? listOf(value, readOffer) : undefined;
}

/** The repo's name from `/create`. */
export function readMade(value: unknown): string | undefined {
  const repository = fieldsOf(value)?.repository;
  return typeof repository === 'string' ? repository : undefined;
}

/** The new repo and save from `/fork` or `/forkHistory`. */
export function readRemixed(value: unknown): Remixed | undefined {
  const fields = fieldsOf(value);
  const { repoName, projectData } = fields ?? {};
  if (typeof repoName !== 'string' || typeof projectData !== 'string') return undefined;
  return { repoName, save: projectData };
}

/** The save text from `/getProjectData`. */
export function readContent(value: unknown): string | undefined {
  const content = fieldsOf(value)?.content;
  return typeof content === 'string' ? content : undefined;
}

/** The save text from `/getProjectDataAtCommit`, which answers with the saved JSON itself. */
export function readSaveAt(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

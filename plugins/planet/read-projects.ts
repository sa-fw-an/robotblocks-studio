import { fieldsOf, listOf, numberOr, textOr } from './read-fields';

/** A project on Planet as Explore shows it. `repoName` is its repo, the name the server knows it by. */
export type SharedProject = {
  repoName: string;
  title: string;
  description: string;
  tags: string[];
  // The maker's username, or for a project from before accounts the name typed then, or ''.
  maker: string;
  // Made with an account, so the maker's other projects can be listed.
  hasMakerPage: boolean;
  likes: number;
  downloads: number;
  hasThumbnail: boolean;
  // Shown to everyone on Planet, or only to its owner.
  isShown: boolean;
  // When it was made and last changed, as ISO times, or '' when the server didn't say.
  created: string;
  updated: string;
};

/** One page of projects, and whether there is a page after it. */
export type ProjectPage = { projects: SharedProject[]; hasMore: boolean };

/** A tag to choose in Explore and the publish form: its name as sent, the words shown, and how many use it. */
export type TagChoice = { name: string; words: string; uses: number; isShownFirst: boolean };

/** The tags of a project, split by commas, as the server keeps them in `theme`. */
export function splitTags(theme: string): string[] {
  const tags = theme.split(',').map((tag) => tag.trim().toLowerCase());
  return [...new Set(tags.filter((tag) => tag !== '' && tag !== 'default'))];
}

/** One project row from the server, or undefined when it isn't one. */
export function readProject(value: unknown): SharedProject | undefined {
  const fields = fieldsOf(value);
  if (fields === undefined || typeof fields.repoName !== 'string') return undefined;
  const { repoName } = fields;
  return {
    repoName,
    title: textOr(fields.projectName, '') || repoName,
    description: textOr(fields.description, ''),
    tags: splitTags(textOr(fields.theme, '')),
    maker: textOr(fields.maker, textOr(fields.creatorName, '')),
    hasMakerPage: typeof fields.maker === 'string',
    likes: numberOr(fields.likes, 0),
    downloads: numberOr(fields.downloads, 0),
    hasThumbnail: fields.hasThumbnail === 1,
    isShown: fields.visible === 1,
    created: textOr(fields.createdAt, ''),
    updated: textOr(fields.updatedAt, ''),
  };
}

/** A page of projects from `/allRepos` or `/search`. Rows that aren't projects are left out. */
export function readProjectPage(value: unknown): ProjectPage | undefined {
  const fields = fieldsOf(value);
  const meta = fieldsOf(fields?.meta);
  if (fields === undefined || meta === undefined || !Array.isArray(fields.data)) return undefined;
  const page = numberOr(meta.page, 1);
  const totalPages = numberOr(meta.totalPages, 1);
  return { projects: listOf(fields.data, readProject), hasMore: page < totalPages };
}

/** A project of the signed-in account from `/mine`, with the repo it was remixed from and its title, or '' for
 * each, and how many offers wait. */
export type OwnProject = SharedProject & {
  remixedFrom: string;
  remixedTitle: string;
  offers: number;
};

function readOwnProject(value: unknown): OwnProject | undefined {
  const project = readProject(value);
  if (project === undefined) return undefined;
  const fields = fieldsOf(value);
  return {
    ...project,
    remixedFrom: textOr(fields?.remixedFrom, ''),
    remixedTitle: textOr(fields?.remixedTitle, ''),
    offers: numberOr(fields?.offers, 0),
  };
}

/** Every project of the signed-in account, from `/mine`. */
export function readOwnProjects(value: unknown): OwnProject[] | undefined {
  const data = fieldsOf(value)?.data;
  return Array.isArray(data) ? listOf(data, readOwnProject) : undefined;
}

function readTag(name: string, value: unknown): TagChoice | undefined {
  const fields = fieldsOf(value);
  if (fields === undefined || name === '') return undefined;
  return {
    name,
    words: textOr(fields.TagName, name),
    uses: numberOr(fields.usageCount, 0),
    isShownFirst: fields.IsDisplayTag === '1',
  };
}

/** The tags from `/tagManifest`, most used first. */
export function readTagManifest(value: unknown): TagChoice[] | undefined {
  const data = fieldsOf(fieldsOf(value)?.data);
  if (data === undefined) return undefined;
  const tags = Object.entries(data).map(([name, entry]) => readTag(name, entry));
  return tags.filter((tag) => tag !== undefined).sort((first, second) => second.uses - first.uses);
}

/** How many like a project now, from `/like`. */
export function readLikes(value: unknown): number | undefined {
  const likes = fieldsOf(value)?.likes;
  return typeof likes === 'number' ? likes : undefined;
}

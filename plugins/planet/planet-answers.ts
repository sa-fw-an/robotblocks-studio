/** A project on Planet as the list shows it. */
export type SharedProject = {
  id: string;
  title: string;
  description: string;
  tags: string[];
  // A PNG as a data URL, or null with no picture.
  thumbnail: string | null;
  remixes: number;
};

/** One page of the list, and whether there is a next one. */
export type SharedPage = { projects: SharedProject[]; hasMore: boolean };

/** What publishing gives back: the new project's id and its secret owner key. */
export type Published = { id: string; ownerKey: string };

const PNG_DATA_URL_START = 'data:image/png;base64,';
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

type Fields = Record<string, unknown>;

function fieldsOf(value: unknown): Fields | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  // A non-null object that is not a list: its fields are read one by one and each is checked.
  return value as Fields;
}

function textList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

// Only a PNG data URL becomes a picture's address, so an answer can never point the page somewhere else.
function thumbnailOf(value: unknown): string | null {
  return typeof value === 'string' && value.startsWith(PNG_DATA_URL_START) ? value : null;
}

// A shared project from the server's answer, checked field by field, or undefined when it isn't one.
function readSharedProject(value: unknown): SharedProject | undefined {
  const fields = fieldsOf(value);
  if (fields === undefined) return undefined;
  const { id, title, description, remixes } = fields;
  if (typeof id !== 'string' || typeof title !== 'string') return undefined;
  return {
    id,
    title,
    description: typeof description === 'string' ? description : '',
    tags: textList(fields.tags),
    thumbnail: thumbnailOf(fields.thumbnail),
    remixes: typeof remixes === 'number' ? remixes : 0,
  };
}

/** A page of the list from the server's answer. Entries that aren't projects are left out. */
export function readSharedPage(value: unknown): SharedPage | undefined {
  const fields = fieldsOf(value);
  if (fields === undefined || !Array.isArray(fields.projects)) return undefined;
  const projects = fields.projects
    .map(readSharedProject)
    .filter((project) => project !== undefined);
  return { projects, hasMore: fields.hasMore === true };
}

/** The save file, as base64, from the answer for one project. */
export function readSaveFile(value: unknown): string | undefined {
  const file = fieldsOf(value)?.file;
  return typeof file === 'string' && BASE64.test(file) ? file : undefined;
}

/** The id and owner key from the answer to a publish. */
export function readPublished(value: unknown): Published | undefined {
  const fields = fieldsOf(value);
  if (fields === undefined) return undefined;
  const { id, ownerKey } = fields;
  if (typeof id !== 'string' || typeof ownerKey !== 'string') return undefined;
  return { id, ownerKey };
}

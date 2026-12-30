import type { Drafts } from './drafts';
import { EMPTY_JOURNAL } from './journal';
import type { Journal, LessonPage, Memory, NotePage } from './journal';
import { ISLANDS } from './lesson';
import type { Island } from './lesson';
import { NO_PROGRESS } from './progress';
import type { LessonRecord, Progress } from './progress';

// What the browser kept comes from outside the app, so each field is checked as it is read.
type Fields = Record<string, unknown>;

function fieldsOf(value: unknown): Fields | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  // A non-null object that is not a list: each field is checked on its own below.
  return value as Fields;
}

function textList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((each) => typeof each === 'string') : [];
}

function readList<Item>(value: unknown, read: (fields: Fields) => Item | undefined): Item[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((each) => {
      const fields = fieldsOf(each);
      return fields === undefined ? undefined : read(fields);
    })
    .filter((item) => item !== undefined);
}

function isIsland(name: string): name is Island {
  return ISLANDS.some((island) => island === name);
}

function readRecord(value: unknown): LessonRecord | undefined {
  const fields = fieldsOf(value);
  if (fields === undefined) return undefined;
  return { isDone: fields.isDone === true, badges: textList(fields.badges) };
}

/** Progress as kept; anything broken reads as not done, so the next change writes good data over it. */
function readProgress(value: unknown): Progress {
  const fields = fieldsOf(value);
  const lessons = fieldsOf(fields?.lessons);
  if (fields === undefined || lessons === undefined) return NO_PROGRESS;
  const records = Object.entries(lessons).map(([key, kept]) => [key, readRecord(kept)] as const);
  const kept = records.filter((entry): entry is [string, LessonRecord] => entry[1] !== undefined);
  return { lessons: Object.fromEntries(kept), islands: textList(fields.islands).filter(isIsland) };
}

function readMemory(fields: Fields): Memory | undefined {
  const { id, text, changed } = fields;
  if (typeof id !== 'string' || typeof text !== 'string' || typeof changed !== 'string')
    return undefined;
  return { id, text, changed };
}

function readLessonPage(fields: Fields): LessonPage | undefined {
  const { lesson, finished } = fields;
  if (typeof lesson !== 'number' || typeof finished !== 'string') return undefined;
  return { lesson, finished, memories: readList(fields.memories, readMemory) };
}

function readNotePage(fields: Fields): NotePage | undefined {
  const { id, title, changed } = fields;
  if (typeof id !== 'string' || typeof title !== 'string' || typeof changed !== 'string') {
    return undefined;
  }
  return { id, title, changed, thoughts: readList(fields.thoughts, readMemory) };
}

/** The journal as kept; pages that can't be read are left out. */
function readJournal(value: unknown): Journal {
  const fields = fieldsOf(value);
  if (fields === undefined) return EMPTY_JOURNAL;
  const pages = readList(Object.values(fieldsOf(fields.lessonPages) ?? {}), readLessonPage);
  const lessonPages = Object.fromEntries(pages.map((page) => [String(page.lesson), page]));
  return { lessonPages, notePages: readList(fields.notePages, readNotePage) };
}

function readDrafts(value: unknown): Drafts {
  const boxes = Object.entries(fieldsOf(value) ?? {});
  return Object.fromEntries(
    boxes.filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  );
}

/** What the lessons keep in this browser: the learner's progress and journal, and what is typed in it but not saved yet. */
export type Kept = { progress: Progress; journal: Journal; drafts: Drafts };

/** What the Lessons tool kept, read field by field; nothing kept yet reads as a fresh start. */
export function readKept(value: unknown): Kept {
  const fields = fieldsOf(value);
  return {
    progress: readProgress(fields?.progress),
    journal: readJournal(fields?.journal),
    drafts: readDrafts(fields?.drafts),
  };
}

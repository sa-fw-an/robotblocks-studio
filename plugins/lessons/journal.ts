/** One thing a learner wrote: its words and when it last changed, as an ISO date. */
export type Memory = { id: string; text: string; changed: string };

/** A page of the journal for a finished lesson, holding the learner's memories of it. */
export type LessonPage = { lesson: number; finished: string; memories: readonly Memory[] };

/** A page of the learner's own, with a title and any number of thoughts. */
export type NotePage = { id: string; title: string; changed: string; thoughts: readonly Memory[] };

/** The Explorer Journal, kept in this browser, never in the project. */
export type Journal = {
  lessonPages: Readonly<Record<string, LessonPage>>;
  notePages: readonly NotePage[];
};

/** A journal with nothing in it yet. */
export const EMPTY_JOURNAL: Journal = { lessonPages: {}, notePages: [] };

function makeId(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

/** The lesson's page, made when the lesson is first finished and kept after that. */
export function addLessonPage(journal: Journal, lesson: number): Journal {
  const key = String(lesson);
  if (journal.lessonPages[key] !== undefined) return journal;
  const page: LessonPage = { lesson, finished: now(), memories: [] };
  return { ...journal, lessonPages: { ...journal.lessonPages, [key]: page } };
}

/** The lesson pages in lesson order. */
export function listLessonPages(journal: Journal): LessonPage[] {
  return Object.values(journal.lessonPages).toSorted(
    (first, second) => first.lesson - second.lesson,
  );
}

/** Changes the memories of a lesson's page, making the page if it is missing. */
export function changeMemories(
  journal: Journal,
  lesson: number,
  change: (memories: readonly Memory[]) => readonly Memory[],
): Journal {
  const withPage = addLessonPage(journal, lesson);
  const key = String(lesson);
  const page = withPage.lessonPages[key];
  if (page === undefined) return withPage;
  const changed = { ...page, memories: change(page.memories) };
  return { ...withPage, lessonPages: { ...withPage.lessonPages, [key]: changed } };
}

/** Changes one note page, found by id, and moves it to the top as the newest. */
export function changeNotePage(
  journal: Journal,
  id: string,
  change: (page: NotePage) => NotePage,
): Journal {
  const page = journal.notePages.find((each) => each.id === id);
  if (page === undefined) return journal;
  const others = journal.notePages.filter((each) => each.id !== id);
  return { ...journal, notePages: [{ ...change(page), changed: now() }, ...others] };
}

/** A new note page at the top, with its first thought if one was written. */
export function addNotePage(journal: Journal, title: string, firstThought: string): Journal {
  const thoughts =
    firstThought === '' ? [] : [{ id: makeId(), text: firstThought, changed: now() }];
  const page: NotePage = { id: makeId(), title, changed: now(), thoughts };
  return { ...journal, notePages: [page, ...journal.notePages] };
}

/** The journal without one note page. */
export function removeNotePage(journal: Journal, id: string): Journal {
  return { ...journal, notePages: journal.notePages.filter((page) => page.id !== id) };
}

/** A list of memories with one more at the end. */
export function addMemory(memories: readonly Memory[], text: string): Memory[] {
  return [...memories, { id: makeId(), text, changed: now() }];
}

/** A list of memories with one of them rewritten. */
export function rewriteMemory(memories: readonly Memory[], id: string, text: string): Memory[] {
  return memories.map((memory) =>
    memory.id === id ? { ...memory, text, changed: now() } : memory,
  );
}

/** A list of memories without one of them. */
export function removeMemory(memories: readonly Memory[], id: string): Memory[] {
  return memories.filter((memory) => memory.id !== id);
}

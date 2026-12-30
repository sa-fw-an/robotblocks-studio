/** Words typed in the journal but not saved yet, by the box they are in. Kept, so going back or closing loses none. */
export type Drafts = Readonly<Record<string, string>>;

/** The journal's drafts as its pages use them. Writing `undefined` lets a draft go. */
export type DraftKeeper = {
  read: (box: string) => string | undefined;
  write: (box: string, text: string | undefined) => void;
};

/** The box that adds to a lesson's page. The question after a finished lesson fills the same one. */
export function lessonBox(lesson: number): string {
  return `lesson-${String(lesson)}`;
}

/** The drafts with one box's words changed, or let go with `undefined`. */
export function withDraft(drafts: Drafts, box: string, text: string | undefined): Drafts {
  const others = Object.entries(drafts).filter(([each]) => each !== box);
  return Object.fromEntries(text === undefined ? others : [...others, [box, text]]);
}

/** What a mentor's turn is: a question, a choice of two or three parts, the offer to stop, the
 * question about next time, or a floor request (no usable words: the app asks its own question). */
export type TurnKind = 'question' | 'choice' | 'wrap-offer' | 'next-step-ask' | 'floor-request';

/** How the learner seems, as the model read their last answer. */
export type Engagement = 'engaged' | 'unsure' | 'frustrated' | 'checked-out';

/** Why a talk ended: the learner said so, stayed checked out after the offer to stop, the talk
 * reached its length, or the model gave no usable turn several times in a row. */
type EndReason = 'learner-done' | 'disengaged' | 'budget' | 'guard-exhausted';

/** A mentor's turn as the app keeps it and sends it back: its words, and what the server stamped on
 * it when it was made, since later turns are decided from these stamps, never from the words. */
export type MentorTurn = {
  role: 'mentor';
  text: string;
  kind: TurnKind;
  engagement: Engagement;
  simplified: boolean;
};

/** The learner's answer, as they typed it. */
type LearnerTurn = { role: 'learner'; text: string };

/** One turn of a reflection talk. */
export type TalkTurn = MentorTurn | LearnerTurn;

/** What the learner made, as the model reads it: its title (or ''), its blocks, the kind of work,
 * how long they worked on it (or undefined), and what they said last time they would try next (or ''). */
export type Work = {
  title: string;
  outline: string;
  kind: string;
  spentSeconds: number | undefined;
  previousNextStep: string;
};

/** The model's one reply for a turn: the question, and its reads of the learner. */
export type ModelTurn = {
  text: string;
  isOpen: boolean;
  asksAboutPeople: boolean;
  engagement: Engagement;
  learnerWantsStop: boolean;
  learnerWantsMore: boolean;
  flagOwnTurn: boolean;
};

/** The next mentor turn: its kind, its words (none for a floor request), and its stamps. */
export type NextTurn = {
  kind: TurnKind;
  text?: string;
  isOpen: boolean;
  simplified: boolean;
  peopleAdjacent: boolean;
  engagement: Engagement;
};

/** The end of a talk: why, the learner's own words about next time (null when unasked or blank),
 * and whether that question was asked at all. */
export type TalkEnd = { reason: EndReason; nextStep: string | null; asked: boolean };

/** Every engagement the model may read. */
export const ENGAGEMENTS: readonly Engagement[] = [
  'engaged',
  'unsure',
  'frustrated',
  'checked-out',
];

/** Every kind of mentor turn. */
export const TURN_KINDS: readonly TurnKind[] = [
  'question',
  'choice',
  'wrap-offer',
  'next-step-ask',
  'floor-request',
];

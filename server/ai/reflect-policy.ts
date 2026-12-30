import { turnProblem } from './reflect-guard.ts';
import type { Phase } from './reflect-prompts.ts';
import type {
  Engagement,
  MentorTurn,
  ModelTurn,
  NextTurn,
  TalkEnd,
  TalkTurn,
  TurnKind,
} from './reflect-types.ts';

// Turn budgets, counted in the learner's answers. The stop is offered at the soft budget; going on
// buys EXTENSION_TURNS more questions, then a last question about next time.
export const SOFT_BUDGET = 4;
export const EXTENSION_TURNS = 2;
// Unusable model turns in a row before the talk ends.
export const GUARD_EXHAUST = 3;
// Past this, only a question about next time that is still owed is asked.
export const HARD_CAP = SOFT_BUDGET + 1 + EXTENSION_TURNS + GUARD_EXHAUST;

const STUCK: readonly Engagement[] = ['unsure', 'frustrated'];
const ASKED: readonly TurnKind[] = ['question', 'choice'];

/** Where a talk stands before the model is asked: ended already, or the phase of the next turn. */
export type Before = { end: TalkEnd } | { phase: Phase | undefined };

function mentorTurns(talk: readonly TalkTurn[]): MentorTurn[] {
  return talk.filter((turn) => turn.role === 'mentor');
}

/** True once a question was asked after the stop was offered. */
function isExtended(turns: readonly MentorTurn[]): boolean {
  const offer = turns.findIndex((turn) => turn.kind === 'wrap-offer');
  return offer !== -1 && turns.slice(offer + 1).some((turn) => ASKED.includes(turn.kind));
}

/** How far down the ladder for a stuck learner the talk is: 0 before any stuck read, 1 after a
 * simpler question, 2 after a choice. A floor request read as engaged neither resets nor climbs it. */
function ladderRung(turns: readonly MentorTurn[]): number {
  let rung = 0;
  for (const turn of [...turns].reverse()) {
    if (![...ASKED, 'floor-request'].includes(turn.kind)) break;
    if (turn.kind === 'floor-request' && turn.engagement === 'engaged') continue;
    if (!STUCK.includes(turn.engagement)) break;
    if (turn.kind === 'choice') return 2;
    if (turn.simplified) rung = 1;
  }
  return rung;
}

/** Whether the offer to stop comes before the budget: the learner seemed checked out, or stayed
 * stuck past both rungs. A choice's read is older than the answer to it, so the offer waits a turn. */
function isWayOutDue(turns: readonly MentorTurn[]): boolean {
  const last = turns.at(-1);
  if (last === undefined) return false;
  if (last.engagement === 'checked-out') return true;
  return STUCK.includes(last.engagement) && last.kind !== 'choice' && ladderRung(turns) >= 2;
}

function phaseOf(turns: readonly MentorTurn[], answers: number): Phase | undefined {
  if (turns.at(-1)?.kind === 'wrap-offer') return 'after-offer';
  const isOffered = turns.some((turn) => turn.kind === 'wrap-offer');
  if (!isOffered && (answers >= SOFT_BUDGET || isWayOutDue(turns))) return 'wrap-offer';
  if (isOffered && (!isExtended(turns) || answers >= SOFT_BUDGET + 1 + EXTENSION_TURNS)) {
    return 'next-step-ask';
  }
  return ladderRung(turns) === 1 ? 'choice' : undefined;
}

/** The learner's last answer as typed, trimmed; null when it is blank. */
function lastAnswer(talk: readonly TalkTurn[]): string | null {
  const last = talk.at(-1);
  const text = last?.role === 'learner' ? last.text.trim() : '';
  return text === '' ? null : text;
}

/** What happens before the model is asked: an answer to the question about next time ends the talk
 * with the learner's own words, and a talk past the hard cap ends; otherwise the next turn's phase. */
export function beforeModel(talk: readonly TalkTurn[]): Before {
  const turns = mentorTurns(talk);
  const answers = talk.length - turns.length;
  if (turns.at(-1)?.kind === 'next-step-ask') {
    const reason = isExtended(turns) ? 'budget' : 'learner-done';
    return { end: { reason, nextStep: lastAnswer(talk), asked: true } };
  }
  const phase = phaseOf(turns, answers);
  if (answers >= HARD_CAP && phase !== 'next-step-ask') {
    return { end: { reason: 'budget', nextStep: null, asked: false } };
  }
  return { phase };
}

/** A turn with no usable words, for the app to ask its own question; or, after too many in a row, the end. */
function floorTurn(
  talk: readonly TalkTurn[],
  engagement: Engagement | undefined,
): NextTurn | TalkEnd {
  const turns = mentorTurns(talk);
  const lastGood = turns.findLastIndex((turn) => turn.kind !== 'floor-request');
  const floorsInARow = turns.length - 1 - lastGood;
  if (floorsInARow + 1 >= GUARD_EXHAUST)
    return { reason: 'guard-exhausted', nextStep: null, asked: false };
  const stamps = { isOpen: false, simplified: false, peopleAdjacent: false };
  return { kind: 'floor-request', engagement: engagement ?? 'engaged', ...stamps };
}

// The kind of turn the phase asks for; after the offer, the learner's reply decides.
function kindFor(phase: Phase | undefined, read: ModelTurn): TurnKind {
  if (phase === 'after-offer') {
    return read.learnerWantsMore && !read.learnerWantsStop ? 'question' : 'next-step-ask';
  }
  return phase ?? 'question';
}

// The end the model's reads call for, or undefined to go on. A stop outside the closing questions
// ends at once; inside them the question about next time is still asked.
function endFromRead(phase: Phase | undefined, read: ModelTurn): TalkEnd | undefined {
  const isClosing = phase === 'after-offer' || phase === 'next-step-ask';
  if (read.learnerWantsStop && !isClosing)
    return { reason: 'learner-done', nextStep: null, asked: false };
  if (phase === 'after-offer' && read.engagement === 'checked-out') {
    return { reason: 'disengaged', nextStep: null, asked: false };
  }
  return undefined;
}

/** The next turn or the end, from the model's reads and the phase, never from its words. A reply that
 * can't be read, or a turn that fails the check or that the model flagged, becomes a floor request. */
export function afterModel(
  talk: readonly TalkTurn[],
  phase: Phase | undefined,
  reply: ModelTurn | undefined,
): NextTurn | TalkEnd {
  if (reply === undefined) return floorTurn(talk, undefined);
  // Before the learner has written anything, nothing can be read about them.
  const read: ModelTurn =
    talk.length === 0
      ? { ...reply, engagement: 'engaged', learnerWantsStop: false, learnerWantsMore: false }
      : reply;
  const end = endFromRead(phase, read);
  if (end !== undefined) return end;
  const kind = kindFor(phase, read);
  if (read.flagOwnTurn || turnProblem(read.text) !== undefined) {
    return floorTurn(talk, read.engagement);
  }
  return {
    kind,
    text: read.text,
    isOpen: read.isOpen,
    simplified: ASKED.includes(kind) && STUCK.includes(read.engagement),
    peopleAdjacent: read.asksAboutPeople,
    engagement: read.engagement,
  };
}

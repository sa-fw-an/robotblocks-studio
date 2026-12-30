import { expect, test } from 'vitest';
import {
  afterModel,
  beforeModel,
  EXTENSION_TURNS,
  GUARD_EXHAUST,
  HARD_CAP,
  SOFT_BUDGET,
} from '../../ai/reflect-policy.ts';
import type {
  Engagement,
  MentorTurn,
  ModelTurn,
  TalkTurn,
  TurnKind,
} from '../../ai/reflect-types.ts';

function reply(parts: Partial<ModelTurn> = {}): ModelTurn {
  return {
    text: 'What does a player do first?',
    isOpen: true,
    asksAboutPeople: false,
    engagement: 'engaged',
    learnerWantsStop: false,
    learnerWantsMore: false,
    flagOwnTurn: false,
    ...parts,
  };
}

function mentor(
  kind: TurnKind = 'question',
  engagement: Engagement = 'engaged',
  simplified = false,
): MentorTurn {
  return { role: 'mentor', text: 'q', kind, engagement, simplified };
}

function answer(text = 'some words'): TalkTurn {
  return { role: 'learner', text };
}

// Rounds of a mentor question and the learner's answer.
function rounds(count: number): TalkTurn[] {
  return Array.from({ length: count }, () => [mentor(), answer()]).flat();
}

// One turn, as the route takes it: maybe ended before the model, else decided from its reply.
function turn(talk: TalkTurn[], modelReply: ModelTurn | undefined) {
  const before = beforeModel(talk);
  return 'end' in before ? before.end : afterModel(talk, before.phase, modelReply);
}

test('the first turn is a question stamped from the read', () => {
  expect(turn([], reply({ asksAboutPeople: true }))).toEqual({
    kind: 'question',
    text: 'What does a player do first?',
    isOpen: true,
    simplified: false,
    peopleAdjacent: true,
    engagement: 'engaged',
  });
});

test('the opening turn ignores reads about a learner who has not written yet', () => {
  const opening = turn([], reply({ engagement: 'checked-out', learnerWantsStop: true }));

  expect(opening).toMatchObject({ kind: 'question', engagement: 'engaged', simplified: false });
});

test("the learner's words never change the decision, however long", () => {
  const short = [...rounds(1), mentor(), answer('ok')];
  const long = [...rounds(1), mentor(), answer('好的'.repeat(400))];

  expect(turn(short, reply())).toEqual(turn(long, reply()));
});

test('a reply that can not be read, a broken turn, or one the model flagged becomes a floor request', () => {
  expect(turn([], undefined)).toMatchObject({ kind: 'floor-request', engagement: 'engaged' });
  expect(turn(rounds(1), reply({ text: 'What?\nWhy?', engagement: 'unsure' }))).toMatchObject({
    kind: 'floor-request',
    engagement: 'unsure',
  });
  expect(turn([], reply({ flagOwnTurn: true }))).toMatchObject({ kind: 'floor-request' });
});

test('floor requests in a row end the talk, and one good turn starts the count again', () => {
  const floors = Array.from({ length: GUARD_EXHAUST - 1 }, () => [
    mentor('floor-request'),
    answer('?'),
  ]).flat();

  expect(turn(floors, undefined)).toEqual({
    reason: 'guard-exhausted',
    nextStep: null,
    asked: false,
  });
  expect(
    turn([mentor('floor-request'), answer('?'), mentor(), answer('ok')], undefined),
  ).toMatchObject({
    kind: 'floor-request',
  });
});

test('a stuck read gets a simpler question, then a choice, then one more gentle turn', () => {
  expect(turn(rounds(1), reply({ engagement: 'unsure' }))).toMatchObject({
    kind: 'question',
    simplified: true,
  });
  const simplified = [...rounds(1), mentor('question', 'unsure', true), answer('idk')];
  expect(turn(simplified, reply({ engagement: 'frustrated' }))).toMatchObject({
    kind: 'choice',
    simplified: true,
  });
  const chose = [...simplified, mentor('choice', 'frustrated', true), answer('no')];
  expect(turn(chose, reply({ engagement: 'unsure' }))).toMatchObject({
    kind: 'question',
    simplified: true,
  });
});

test('a quiet learner is never ended on: the way out is offered first', () => {
  const stuck = [
    ...rounds(1),
    mentor('question', 'unsure', true),
    answer('idk'),
    mentor('choice', 'frustrated', true),
    answer('no'),
    mentor('question', 'unsure', true),
    answer('hmm'),
  ];

  expect(turn(stuck, reply({ engagement: 'unsure' }))).toMatchObject({
    kind: 'wrap-offer',
    simplified: false,
  });
});

test('checked out earns the offer, and only staying checked out after it ends the talk', () => {
  const checkedOut = [mentor('question', 'checked-out'), answer('meh')];
  expect(turn(checkedOut, reply())).toMatchObject({ kind: 'wrap-offer' });
  const offered = [...checkedOut, mentor('wrap-offer', 'checked-out'), answer('whatever')];
  expect(turn(offered, reply({ engagement: 'checked-out' }))).toEqual({
    reason: 'disengaged',
    nextStep: null,
    asked: false,
  });
});

test('a stop in the middle of the talk ends it on the spot, with nothing asked', () => {
  expect(turn(rounds(2), reply({ learnerWantsStop: true }))).toEqual({
    reason: 'learner-done',
    nextStep: null,
    asked: false,
  });
});

test('at the soft budget the stop is offered; a stop read there still ends at once', () => {
  expect(turn(rounds(SOFT_BUDGET), reply())).toMatchObject({ kind: 'wrap-offer' });
  expect(turn(rounds(SOFT_BUDGET), reply({ learnerWantsStop: true }))).toMatchObject({
    reason: 'learner-done',
  });
});

test('an unclear answer to the offer reads as stop: the question about next time is asked', () => {
  const offered = [...rounds(SOFT_BUDGET), mentor('wrap-offer'), answer('hmm')];

  expect(turn(offered, reply())).toMatchObject({ kind: 'next-step-ask' });
});

test('wanting more buys a short extension, then a close with no second offer', () => {
  const offered = [...rounds(SOFT_BUDGET), mentor('wrap-offer'), answer('more!')];
  expect(turn(offered, reply({ learnerWantsMore: true }))).toMatchObject({ kind: 'question' });
  const extended = [...offered, ...rounds(EXTENSION_TURNS)];
  expect(turn(extended, reply())).toMatchObject({ kind: 'next-step-ask' });
});

test("the answer about next time ends the talk with the learner's own words, without the model", () => {
  const asked = [
    ...rounds(SOFT_BUDGET),
    mentor('wrap-offer'),
    answer('no'),
    mentor('next-step-ask'),
  ];

  expect(beforeModel([...asked, answer('  add drums  ')])).toEqual({
    end: { reason: 'learner-done', nextStep: 'add drums', asked: true },
  });
  expect(beforeModel([...asked, answer('   ')])).toEqual({
    end: { reason: 'learner-done', nextStep: null, asked: true },
  });
});

test('after an extension, the close is the budget', () => {
  const offered = [...rounds(SOFT_BUDGET), mentor('wrap-offer'), answer('more'), ...rounds(1)];

  expect(beforeModel([...offered, mentor('next-step-ask'), answer('a bass')])).toEqual({
    end: { reason: 'budget', nextStep: 'a bass', asked: true },
  });
});

test('past the hard cap the talk ends without asking the model', () => {
  expect(beforeModel(rounds(HARD_CAP))).toMatchObject({
    end: { reason: 'budget', asked: false },
  });
});

test('a stop read while the question about next time is due still gets it asked', () => {
  const offered = [...rounds(SOFT_BUDGET), mentor('wrap-offer'), answer('bye')];

  expect(turn(offered, reply({ learnerWantsStop: true }))).toMatchObject({ kind: 'next-step-ask' });
});

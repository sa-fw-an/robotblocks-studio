import { fieldOf, readTrimmedText } from '../json.ts';
import type { JsonValue } from '../json.ts';
import { readPlugins, specsFor } from './block-specs.ts';
import { isProject, readProject } from './project-reader.ts';
import { asData, cutText } from './prompt-text.ts';
import type { MentorTurn, TalkTurn, Work } from './reflect-types.ts';
import { ENGAGEMENTS, TURN_KINDS } from './reflect-types.ts';
import { renderProject } from './render-project.ts';

const MOST_OUTLINE_CHARACTERS = 20_000;
// Enough to ask a good question about any project: a longer outline only costs more.
const MOST_SENT_OUTLINE_CHARACTERS = 8_000;
const MOST_TITLE_CHARACTERS = 200;
// A whole talk, to its hard cap and the answer about next time: the turns are counted, so none are cut.
const MOST_MESSAGES = 24;
const MOST_MESSAGE_CHARACTERS = 2_000;
// As much as the app sends (`plugins/ai/ask-mentor.ts`): change both together.
const MOST_TALK_CHARACTERS = 20_000;
// About a week of work, more than any one project takes.
const MOST_SPENT_SECONDS = 604_800;

/** The kind of work each mentor the learner can choose talks about. */
const MENTOR_KINDS: Readonly<Record<string, string>> = {
  guide: 'a whole project of music, drawing and code',
  music: 'music',
  code: 'code',
};

/** What a reflection body holds: the work, the talk so far, and whether to sum it up. */
export type ReflectBody = { work: Work; talk: TalkTurn[]; isEnding: boolean };

// A mentor's turn, with the stamps the server gave it; a turn sent without them, as older apps send
// it, is a plain question read as engaged.
function readMentorTurn(message: unknown, text: string): MentorTurn | undefined {
  const kind = fieldOf(message, 'kind') ?? 'question';
  const engagement = fieldOf(message, 'engagement') ?? 'engaged';
  const simplified = fieldOf(message, 'simplified') ?? false;
  const knownKind = TURN_KINDS.find((known) => known === kind);
  const knownEngagement = ENGAGEMENTS.find((known) => known === engagement);
  if (knownKind === undefined || knownEngagement === undefined) return undefined;
  if (typeof simplified !== 'boolean') return undefined;
  // A floor request's words are the app's own question, so they may be anything.
  if (knownKind !== 'floor-request' && text.trim() === '') return undefined;
  return { role: 'mentor', text, kind: knownKind, engagement: knownEngagement, simplified };
}

// One turn of the talk: the mentor's at even places, the learner's at odd ones.
function readTurn(message: unknown, index: number): TalkTurn | undefined {
  const role = index % 2 === 0 ? 'mentor' : 'learner';
  const text = fieldOf(message, 'text');
  if (fieldOf(message, 'role') !== role || typeof text !== 'string') return undefined;
  if (text.length > MOST_MESSAGE_CHARACTERS) return undefined;
  return role === 'mentor' ? readMentorTurn(message, text) : { role: 'learner', text };
}

// The talk alternates, mentor first, so it is empty or ends with the learner's answer.
function readTalk(body: JsonValue | undefined): TalkTurn[] | undefined {
  const messages = fieldOf(body, 'messages');
  if (!Array.isArray(messages) || messages.length > MOST_MESSAGES || messages.length % 2 === 1) {
    return undefined;
  }
  const talk = messages.map(readTurn).filter((turn) => turn !== undefined);
  const chars = talk.reduce((sum, { text }) => sum + text.length, 0);
  return talk.length === messages.length && chars <= MOST_TALK_CHARACTERS ? talk : undefined;
}

// The project's blocks: rendered from the project file when the app sends one it can read, else the app's outline.
function readOutline(body: JsonValue | undefined): string | undefined {
  const project = fieldOf(body, 'project');
  if (project !== undefined && !isProject(project)) return undefined;
  const tree = readProject(project);
  if (tree !== undefined) {
    return renderProject(specsFor(readPlugins(body), tree), tree, MOST_SENT_OUTLINE_CHARACTERS);
  }
  return readTrimmedText(fieldOf(body, 'outline'), MOST_OUTLINE_CHARACTERS);
}

function readOptionalText(
  body: JsonValue | undefined,
  name: string,
  most: number,
): string | undefined {
  const value = fieldOf(body, name) ?? '';
  return typeof value === 'string' ? cutText(value.trim(), most) : undefined;
}

function readSpentSeconds(body: JsonValue | undefined): number | undefined | null {
  const value = fieldOf(body, 'spentSeconds');
  if (value === undefined) return undefined;
  const isKnown = typeof value === 'number' && Number.isInteger(value) && value >= 0;
  return isKnown && value <= MOST_SPENT_SECONDS ? value : null;
}

// What the learner made, as the body tells it, or undefined when a part of it is wrong.
function readWork(body: JsonValue | undefined): Work | undefined {
  const outline = readOutline(body);
  const mentor = fieldOf(body, 'mentor');
  const kind =
    typeof mentor === 'string' && Object.hasOwn(MENTOR_KINDS, mentor)
      ? MENTOR_KINDS[mentor]
      : undefined;
  const title = readOptionalText(body, 'title', MOST_TITLE_CHARACTERS);
  const previousNextStep = readOptionalText(body, 'previousNextStep', MOST_MESSAGE_CHARACTERS);
  const spentSeconds = readSpentSeconds(body);
  if (outline === undefined || kind === undefined || title === undefined) return undefined;
  if (previousNextStep === undefined || spentSeconds === null) return undefined;
  const sentOutline = asData(outline.slice(0, MOST_SENT_OUTLINE_CHARACTERS));
  return { title, outline: sentOutline, kind, spentSeconds, previousNextStep };
}

/** A reflection body, or undefined when a field is missing, wrong or too long: `{ outline, mentor,
 * messages, isEnding }`, and maybe `project`, `plugins`, `title`, `spentSeconds` and `previousNextStep`. */
export function readReflectBody(body: JsonValue | undefined): ReflectBody | undefined {
  const work = readWork(body);
  const talk = readTalk(body);
  const isEnding = fieldOf(body, 'isEnding');
  if (work === undefined || talk === undefined || typeof isEnding !== 'boolean') return undefined;
  // A summary needs at least one answer to sum up.
  if (isEnding && talk.length === 0) return undefined;
  return { work, talk, isEnding };
}

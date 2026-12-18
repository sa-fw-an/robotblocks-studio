import type { JsonValue, Reply } from '../json.ts';
import type { AiTool } from './ai-route.ts';
import type { BlockSpecs } from './block-specs.ts';
import { CHILD_SAFE_RULES } from './child-safe.ts';
import { codeProblem } from './code-check.ts';
import { CODE_CHECK, CODE_RULES, GUIDE_INTRO } from './code-rules.ts';
import type { DebugContext } from './debug-context.ts';
import { debugReference, latestAsk, readDebugContext } from './debug-context.ts';
import type { HelperParts } from './debug-fit.ts';
import { fitRequest, smallerParts } from './debug-fit.ts';
import { BORROW_RULES, CAN_DO, CHANGE_MARK, DEBUG_RULES, STYLE } from './debug-rules.ts';
import type { Knowledge } from './knowledge.ts';
import { learnLinksFor, learnLinksRule } from './learn-links.ts';
import type { ModelMessage, ModelRequest } from './model-types.ts';
import { takeLinks } from './take-links.ts';

// The first fenced code block in the answer, like ```js … ```.
const CODE_BLOCK = /```[a-z]*\n([\s\S]*?)```/i;

/** The model's words split into the words to show and the program, when it wrote one. */
export function splitProgram(text: string): { answer: string; code?: string } {
  const found = CODE_BLOCK.exec(text);
  const code = found?.[1]?.trim();
  if (found === null || code === undefined || !code.includes('async function')) {
    return { answer: text };
  }
  const answer = text.replace(found[0], '').trim();
  return { answer, code };
}

function systemPrompt(context: DebugContext, sent: HelperParts): string {
  const problems = context.problems.map((problem) => `- ${problem}`).join('\n') || '- none found';
  const parts = [
    CHILD_SAFE_RULES,
    DEBUG_RULES,
    CAN_DO,
    STYLE,
    CODE_RULES,
    sent.guide === '' ? '' : `${GUIDE_INTRO}\n${sent.guide}`,
    sent.reference === ''
      ? ''
      : `REFERENCE about the app's blocks and example projects:\n${sent.reference}`,
    `PROBLEMS an automatic check found in the project:\n${problems}`,
    learnLinksRule(learnLinksFor(latestAsk(context))),
    sent.borrowCode === '' ? '' : BORROW_RULES,
    CODE_CHECK,
  ];
  return parts.filter((part) => part !== '').join('\n\n');
}

function openProject(sent: HelperParts): string {
  if (sent.isOutline) {
    return `My open project, as an outline of its blocks:\n\`\`\`\n${sent.project}\n\`\`\``;
  }
  return `My open project:\n\`\`\`js\n${sent.project === '' ? '// no blocks yet' : sent.project}\n\`\`\``;
}

// The open project goes before the chat, so the newest message is still the learner's.
function projectMessage(context: DebugContext, sent: HelperParts): string {
  const parts = [
    openProject(sent),
    `The error when I last pressed Play: ${context.error === '' ? 'none' : context.error}`,
  ];
  if (sent.borrowCode !== '') {
    parts.push(`Another project of mine to borrow from:\n\`\`\`js\n${sent.borrowCode}\n\`\`\``);
  }
  return parts.join('\n\n');
}

function debugMessages(context: DebugContext, sent: HelperParts): ModelMessage[] {
  const understood = 'I have your project. What shall we do?';
  return [
    { role: 'user', text: projectMessage(context, sent) },
    { role: 'assistant', text: understood },
    ...sent.chat,
  ];
}

// The whole request, or, when that is too big for the provider, a smaller one rather than none.
function helperRequest(knowledge: Knowledge, context: DebugContext): ModelRequest {
  const whole: HelperParts = {
    project: context.code,
    isOutline: false,
    reference: debugReference(knowledge, context),
    guide: context.guide,
    borrowCode: context.borrowCode,
    chat: context.chat,
  };
  const promptOf = (sent: HelperParts) => ({
    system: systemPrompt(context, sent),
    messages: debugMessages(context, sent),
  });
  const [first, ...smaller] = smallerParts(whole, context);
  return fitRequest([promptOf(first), ...smaller.map(promptOf)]);
}

// The words to show, without the change mark and with the links taken out; then the program, whether
// the words offer a change, and the checked links, each only when there is one.
function debugReply(text: string, ask: string): Reply {
  const { answer, code } = splitProgram(text);
  const canChange = code === undefined && answer.includes(CHANGE_MARK);
  const taken = takeLinks(answer.replace(CHANGE_MARK, ''), learnLinksFor(ask));
  const reply: Record<string, JsonValue> = { answer: taken.text };
  if (code !== undefined) reply.code = code;
  if (canChange) reply.canChange = true;
  if (taken.links.length > 0) reply.links = taken.links;
  return { status: 200, body: reply };
}

/** `POST /ai/debug`: the Helper's chat. The body and reply fields are
 * listed in server/ai/README.md. */
export function makeDebugTool(specs: BlockSpecs, knowledge: Knowledge): AiTool {
  // The body was read once to make the request, so it reads again for the reply.
  const askOf = (body: JsonValue | undefined) => {
    const context = readDebugContext(specs, body);
    return context === undefined ? '' : latestAsk(context);
  };
  const replyAnyway = (text: string, body: JsonValue | undefined) => debugReply(text, askOf(body));
  return {
    toRequest(body) {
      const context = readDebugContext(specs, body);
      if (context === undefined) return undefined;
      return helperRequest(knowledge, context);
    },
    // A program with a common mistake goes back to the model once; still wrong, it goes to the app,
    // which reads it with its own reader and asks again itself.
    toReply(text, body) {
      const { code } = splitProgram(text);
      const problem = code === undefined ? undefined : codeProblem(code);
      return problem === undefined ? replyAnyway(text, body) : { problem };
    },
    toReplyAnyway: replyAnyway,
  };
}

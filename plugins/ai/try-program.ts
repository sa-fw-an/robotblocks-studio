import type { PluginApi } from '@rbs/plugin-api';
import type { CodeService, PutWay } from '../code/services';
import { failureText } from './debug-question';
import { findLostName } from './lost-names';
import { readFailure } from './run-failures';

// Long enough to reach most mistakes, short enough that a program with forever is tried in a moment.
const TRY_SECONDS = 60;

/** What is wrong with a program, in words for the AI, and whether it can go in the project all the same. */
export type ProgramProblem = { words: string; canPut: boolean };

/** Reads a program, then runs it unseen and unheard, before it goes in the project. Gives its first
 * problem, or undefined when it runs well. Blocks already in the project are not its fault, so they are skipped. */
export async function tryProgram(
  api: PluginApi,
  code: string,
  way: PutWay,
): Promise<ProgramProblem | undefined> {
  const codeService = api.services.get<CodeService>('code');
  const unread = codeService.findProblem(code);
  if (unread !== undefined) return { words: unread, canPut: false };
  const before = way === 'add' ? api.program.read().blocks : {};
  const isNew = (block: string) => !Object.hasOwn(before, block);
  const project = codeService.tryOut(code, way);
  if (project === undefined) return undefined;
  const lostName = findLostName(api, project, isNew);
  if (lostName !== undefined) return { words: `When it runs, ${lostName}.`, canPut: true };
  const render = await api.engine.renderHeadless(project, { maxTime: TRY_SECONDS });
  const failure = render.messages
    .filter((message) => message.name === 'run.blockFailed')
    .map((message) => readFailure(message.data))
    .find((found) => found !== undefined && isNew(found.block));
  if (failure === undefined) return undefined;
  return { words: `When it runs, ${failureText(project, failure)}.`, canPut: true };
}

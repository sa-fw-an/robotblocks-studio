import type { PlainObject, Project } from '@rbs/plugin-api';
import { programOutline } from './program-outline';
import type { Failure } from './run-failures';

// The error as the model reads it: the block's full name, the error code, and its details if any.
function failureText(project: Project, failure: Failure): string {
  const name = project.blocks[failure.block]?.name ?? 'a block';
  const details = JSON.stringify(failure.params);
  const hasDetails = details !== 'null' && details !== '{}';
  return `${name} failed with ${failure.code}${hasDetails ? ` ${details}` : ''}`;
}

/** The body of a `/ai/debug` call: the program's outline with the red block marked, its error, and the question. */
export function debugBody(
  project: Project,
  failure: Failure | undefined,
  question: string,
): PlainObject {
  if (failure === undefined) return { outline: programOutline(project), error: '', question };
  const error = failureText(project, failure);
  const outline = programOutline(project, { block: failure.block, words: failure.code });
  return { outline, error, question };
}

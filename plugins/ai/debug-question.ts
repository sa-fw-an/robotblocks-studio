import type { Project } from '@rbs/plugin-api';
import type { Failure } from './run-failures';

/** The error as the model reads it: the block's full name, the error code, and its details if any.
 * Empty when no block has failed. */
export function failureText(project: Project, failure: Failure | undefined): string {
  if (failure === undefined) return '';
  const name = project.blocks[failure.block]?.name ?? 'a block';
  const details = JSON.stringify(failure.params);
  const hasDetails = details !== 'null' && details !== '{}';
  return `${name} failed with ${failure.code}${hasDetails ? ` ${details}` : ''}`;
}

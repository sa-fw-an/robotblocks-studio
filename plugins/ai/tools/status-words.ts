import type { PluginApi } from '@rbs/plugin-api';
import type { AiCheck } from './use-ai-check';
import type { Asking } from './use-ask';

/** The one line a tool's status says, which screen readers hear when it changes. `answered` is the
 * tool's own text key for a good answer. */
export function statusWords(
  api: PluginApi,
  check: AiCheck,
  asking: Asking,
  answered: string,
): string {
  if (check.kind === 'checking') return api.text.find('status.checking');
  if (check.kind === 'off') return check.words;
  if (asking.kind === 'asking') return api.text.find('status.asking');
  if (asking.kind === 'problem') return asking.words;
  if (asking.kind === 'answered') return api.text.find(answered);
  return '';
}

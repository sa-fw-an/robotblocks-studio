import type { PluginApi } from '@rbs/plugin-api';
import type { VoiceProblem } from '../../sound/services';
import type { RecordingEnd } from './recorder';

/** What the tool did last, which its status line tells. */
export type Report =
  // The notes of a recording, what ended it, and the tempo it was hummed at when that is not the tool's.
  | { heard: number; end: RecordingEnd; tempo: number | undefined }
  // Why there are no notes: the microphone, a silent recording, or sounds that are not notes.
  | { problem: VoiceProblem | 'silent' | 'noNotes' }
  | { done: 'made' | 'updated' | 'fitted' | 'fits' };

function countWords(api: PluginApi, count: number): string {
  if (count === 1) return api.text.find('status.oneNote');
  return api.text.find('status.notes').replace('{count}', String(count));
}

/** The words for a report, or for a tune with this many notes when there is none. */
export function reportWords(api: PluginApi, report: Report | undefined, count: number): string {
  const find = (key: string) => api.text.find(key);
  if (report === undefined) return count === 0 ? find('status.ready') : countWords(api, count);
  if ('problem' in report) return find(`problem.${report.problem}`);
  if ('done' in report) return find(`status.${report.done}`);
  const { heard, end, tempo } = report;
  const why = end === 'stop' ? [] : [find(`ended.${end}`)];
  const speed =
    tempo === undefined ? [] : [find('status.ownTempo').replaceAll('{tempo}', String(tempo))];
  return [...why, countWords(api, heard), ...speed].join(' ');
}

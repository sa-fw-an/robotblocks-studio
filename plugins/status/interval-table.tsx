import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { SpelledPitch } from './chord-letters';
import type { HeardInterval } from './intervals';

function intervalWords(api: PluginApi, { name, octaves }: HeardInterval): string {
  const words = api.text.find(`intervals.names.${name}`);
  if (octaves === 0) return words;
  return api.text
    .find('intervals.withOctaves')
    .replace('{interval}', words)
    .replace('{octaves}', String(octaves));
}

type IntervalTableProps = {
  api: PluginApi;
  intervals: readonly HeardInterval[];
  pitchWords: (pitch: SpelledPitch) => string;
};

/** The interval from the lowest note sounding now to each other note, with its size in semitones. */
export function IntervalTable({ api, intervals, pitchWords }: IntervalTableProps): ReactNode {
  return (
    <table className="status-intervals">
      <caption>{api.text.find('intervals.caption')}</caption>
      <thead>
        <tr>
          <th scope="col">{api.text.find('intervals.notes')}</th>
          <th scope="col">{api.text.find('intervals.interval')}</th>
          <th scope="col">{api.text.find('intervals.semitones')}</th>
        </tr>
      </thead>
      <tbody>
        {intervals.map((interval) => (
          <tr key={interval.semitones}>
            <th scope="row">{`${pitchWords(interval.low)} – ${pitchWords(interval.high)}`}</th>
            <td>{intervalWords(api, interval)}</td>
            <td>{interval.semitones}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

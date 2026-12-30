import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { MoveStats } from '../move-stats';
import type { NoteStats } from '../note-stats';
import { LONGEST_SECONDS } from './use-statistics';
import type { PlayedStats } from './use-statistics';

/** One line of the list: a name and its number, or a whole sentence like "No notes played". */
type Line = { label: string; value?: string };

const SECONDS_DECIMALS = 1;

function noteLines(api: PluginApi, notes: NoteStats): Line[] {
  const find = (key: string) => api.text.find(key);
  if (notes.lowest === undefined || notes.highest === undefined) {
    return [{ label: find('noNotes') }];
  }
  const lines: Line[] = [
    { label: find('notes'), value: String(notes.noteCount) },
    { label: find('lowest'), value: notes.lowest.text },
    { label: find('highest'), value: notes.highest.text },
    { label: find('noteNames'), value: notes.noteNames.join(find('listSeparator')) },
  ];
  if (notes.dupletCount > 0) {
    lines.push({ label: find('duplets'), value: String(notes.dupletCount) });
  }
  if (notes.tripletCount > 0) {
    lines.push({ label: find('triplets'), value: String(notes.tripletCount) });
  }
  if (notes.quintupletCount > 0) {
    lines.push({ label: find('quintuplets'), value: String(notes.quintupletCount) });
  }
  return lines;
}

function restLines(api: PluginApi, restCount: number): Line[] {
  return restCount === 0 ? [] : [{ label: api.text.find('rests'), value: String(restCount) }];
}

function moveLines(api: PluginApi, moves: MoveStats): Line[] {
  if (moves.stepsMoved === 0) return [{ label: api.text.find('noMoves') }];
  const stepsText = (steps: number) =>
    api.text.find('steps').replace('{steps}', String(Math.round(steps)));
  return [
    { label: api.text.find('moved'), value: stepsText(moves.stepsMoved) },
    { label: api.text.find('drew'), value: stepsText(moves.stepsDrawn) },
  ];
}

function drumLine(api: PluginApi, drumHits: number): Line {
  if (drumHits === 0) return { label: api.text.find('noDrums') };
  return { label: api.text.find('drumHits'), value: String(drumHits) };
}

function listLines(api: PluginApi, played: PlayedStats): Line[] {
  const seconds = played.seconds.toFixed(SECONDS_DECIMALS);
  return [
    ...noteLines(api, played.notes),
    ...restLines(api, played.notes.restCount),
    drumLine(api, played.notes.drumHits),
    ...moveLines(api, played.moves),
    {
      label: api.text.find('runLength'),
      value: api.text.find('seconds').replace('{seconds}', seconds),
    },
  ];
}

// Only a run that didn't finish by itself gets a sentence saying why its numbers may be short.
function endWords(api: PluginApi, played: PlayedStats): string | undefined {
  if (played.endReason === 'error') return api.text.find('endedWithError');
  if (played.endReason === 'blockLimit') return api.text.find('endedAtBlockLimit');
  if (played.endReason === 'timeLimit') {
    return api.text.find('endedAtTimeLimit').replace('{seconds}', String(LONGEST_SECONDS));
  }
  return undefined;
}

/** The numbers of what one silent run played and drew, with a sentence when it ended early. */
export function PlayedNumbers({ api, played }: { api: PluginApi; played: PlayedStats }): ReactNode {
  const ending = endWords(api, played);
  return (
    <>
      {ending !== undefined && <p className="statistics-warning">{ending}</p>}
      <ul className="statistics-numbers">
        {listLines(api, played).map(({ label, value }) => (
          <li key={label}>
            {value === undefined ? (
              label
            ) : (
              <>
                {label}{' '}
                <strong>
                  {/* Names like "do♯" keep their order right to left. */}
                  <bdi>{value}</bdi>
                </strong>
              </>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

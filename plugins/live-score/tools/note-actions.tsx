import { useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { toggleTie } from '../edit-tie';
import { toggleTuplet } from '../edit-tuplet';
import { findScoreKeeper } from '../score-keeper';

/** A note picked on the score, by tap, click or Space: its note block, and the run time of its head. */
export type PickedNote = { noteBlock: string; at: number };

// How many notes a tuplet takes, as the digit keys offer them.
const TUPLET_COUNTS = [2, 3, 4, 5, 6, 7, 8, 9];

type TupletCountsProps = { words: (key: string) => string; makeTuplet: (count: number) => void };

// One button for each count, each named in full, like "Tuplet of 3 notes".
function TupletCounts({ words, makeTuplet }: TupletCountsProps) {
  return (
    <div role="group" aria-label={words('actions.tupletCounts')} className="rbs-tool-row">
      {TUPLET_COUNTS.map((count) => (
        <button
          key={count}
          type="button"
          className="live-score-count"
          aria-label={words('actions.tupletOf').replace('{count}', String(count))}
          onClick={() => {
            makeTuplet(count);
          }}
        >
          {count}
        </button>
      ))}
    </div>
  );
}

type NoteActionsProps = { api: PluginApi; picked: PickedNote; say: (words: string) => void };

/** The picked note's buttons in the toolbar: Tie, as T does, and Tuplet…, which offers how many notes, as the digit keys do. So a phone can tie and make tuplets without a keyboard (11 §6.4). */
export function NoteActions({ api, picked, say }: NoteActionsProps) {
  const [isTupletOpen, setIsTupletOpen] = useState(false);
  const keeper = findScoreKeeper(api);
  const words = (key: string) => api.text.find(key);
  const makeTuplet = (count: number) => {
    setIsTupletOpen(false);
    say(toggleTuplet(api, keeper, picked, count));
  };
  return (
    <div role="group" aria-label={words('actions.label')} className="live-score-actions">
      <button
        type="button"
        onClick={() => {
          say(toggleTie(api, keeper, picked.noteBlock, picked.at));
        }}
      >
        {words('actions.tie')}
      </button>
      <button
        type="button"
        aria-expanded={isTupletOpen}
        onClick={() => {
          setIsTupletOpen(!isTupletOpen);
        }}
      >
        {words('actions.tuplet')}
      </button>
      {isTupletOpen && <TupletCounts words={words} makeTuplet={makeTuplet} />}
    </div>
  );
}

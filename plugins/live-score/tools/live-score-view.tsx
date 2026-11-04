import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import './live-score.css';
import './live-score-toolbar.css';
import { NoteActions } from './note-actions';
import { PartsSwitch, usePartsView } from './parts-switch';
import type { PickedNote } from './note-actions';
import { ScoreArea } from './score-area';
import { useLiveScore } from './use-live-score';
import { usePlayhead } from './use-playhead';
import type { Playhead } from './use-playhead';

type ToolbarProps = {
  api: PluginApi;
  playhead: Playhead;
  isPianoRoll: boolean;
  setIsPianoRoll: (isPianoRoll: boolean) => void;
  // The Separate parts and Condensed switch.
  partsSwitch: ReactNode;
  // The picked note's buttons, which show only while a note is picked.
  noteActions: ReactNode;
};

// Staff and Piano roll are two halves of one switch; the pressed half is the view shown.
function Toolbar(props: ToolbarProps) {
  const { api, playhead, isPianoRoll, setIsPianoRoll, partsSwitch, noteActions } = props;
  return (
    <div role="toolbar" aria-label={api.text.find('title')} className="rbs-tool-row">
      <div role="group" aria-label={api.text.find('view')} className="live-score-switch">
        <button
          type="button"
          aria-pressed={!isPianoRoll}
          onClick={() => {
            setIsPianoRoll(false);
          }}
        >
          {api.text.find('staff')}
        </button>
        <button
          type="button"
          aria-pressed={isPianoRoll}
          onClick={() => {
            setIsPianoRoll(true);
          }}
        >
          {api.text.find('pianoRoll')}
        </button>
      </div>
      {partsSwitch}
      <button
        type="button"
        className="live-score-toggle"
        aria-pressed={playhead.isFollowing}
        onClick={playhead.follow}
      >
        {api.text.find('follow')}
      </button>
      {noteActions}
    </div>
  );
}

/** The Live score: what the program plays and draws, as sheet music, while it runs (11 §6.4). */
export function LiveScoreView({ api }: ToolProps): ReactNode {
  const liveScore = useLiveScore(api);
  const playhead = usePlayhead(api);
  const { isPianoRoll, isCondensed, showPianoRoll, showCondensed } = usePartsView();
  // What the last edit did, or why it couldn't; a status line, so screen readers say it politely.
  const [status, setStatus] = useState('');
  const [picked, setPicked] = useState<PickedNote | null>(null);
  const isEmpty = liveScore.score.threads.every(
    (thread) => thread.notes.length + thread.moves.length === 0,
  );
  return (
    <div className="live-score rbs-tool-stack">
      <Toolbar
        api={api}
        playhead={playhead}
        isPianoRoll={isPianoRoll}
        setIsPianoRoll={showPianoRoll}
        partsSwitch={
          <PartsSwitch api={api} isCondensed={isCondensed} setIsCondensed={showCondensed} />
        }
        noteActions={
          picked && !isCondensed && <NoteActions api={api} picked={picked} say={setStatus} />
        }
      />
      {isEmpty && <p className="live-score-empty">{api.text.find('empty')}</p>}
      <ScoreArea
        api={api}
        playhead={playhead}
        isPianoRoll={isPianoRoll}
        isCondensed={isCondensed}
        liveScore={liveScore}
        say={setStatus}
        onPick={setPicked}
      />
      <p role="status" className="live-score-status">
        {status}
      </p>
    </div>
  );
}

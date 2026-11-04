import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import './live-score.css';
import './live-score-toolbar.css';
import { NoteActions } from './note-actions';
import type { PickedNote } from './note-actions';
import { ScoreArea } from './score-area';
import { useLiveScore } from './use-live-score';
import { usePlayhead } from './use-playhead';
import type { Playhead } from './use-playhead';
import { useZoom } from './use-zoom';
import type { Zoom } from './use-zoom';
import { useZoomGestures } from './use-zoom-gestures';
import { ZoomButtons } from './zoom-buttons';

type ToolbarProps = {
  api: PluginApi;
  playhead: Playhead;
  zoom: Zoom;
  isPianoRoll: boolean;
  setIsPianoRoll: (isPianoRoll: boolean) => void;
  // The picked note's buttons, which show only while a note is picked.
  noteActions: ReactNode;
};

// Staff and Piano roll are two halves of one switch; the pressed half is the view shown.
function Toolbar(props: ToolbarProps) {
  const { api, playhead, zoom, isPianoRoll, setIsPianoRoll, noteActions } = props;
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
      <button
        type="button"
        className="live-score-toggle"
        aria-pressed={playhead.isFollowing}
        onClick={playhead.follow}
      >
        {api.text.find('follow')}
      </button>
      <ZoomButtons zoom={zoom} words={(key) => api.text.find(key)} />
      {noteActions}
    </div>
  );
}

/** The Live score: what the program plays and draws, as sheet music, while it runs (11 §6.4). */
export function LiveScoreView({ api }: ToolProps): ReactNode {
  const liveScore = useLiveScore(api);
  const scrollRef = useRef<HTMLDivElement>(null);
  const zoom = useZoom(scrollRef);
  const playhead = usePlayhead(api, scrollRef, zoom.level);
  useZoomGestures(scrollRef, zoom);
  const [isPianoRoll, setIsPianoRoll] = useState(false);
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
        zoom={zoom}
        isPianoRoll={isPianoRoll}
        setIsPianoRoll={setIsPianoRoll}
        noteActions={picked && <NoteActions api={api} picked={picked} say={setStatus} />}
      />
      {isEmpty && <p className="live-score-empty">{api.text.find('empty')}</p>}
      <ScoreArea
        api={api}
        playhead={playhead}
        zoom={zoom.level}
        isPianoRoll={isPianoRoll}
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

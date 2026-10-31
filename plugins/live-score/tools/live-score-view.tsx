import { useState } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { timelineWidth, timeX } from '../timeline';
import './live-score.css';
import { ScoreRows } from './score-rows';
import { NAME_WIDTH } from './staff-name';
import { useLiveScore } from './use-live-score';
import { NOTE, useNoteKeys } from './use-note-keys';
import { usePlayhead } from './use-playhead';
import type { Playhead } from './use-playhead';

type ToolbarProps = {
  api: PluginApi;
  playhead: Playhead;
  isPianoRoll: boolean;
  setIsPianoRoll: (isPianoRoll: boolean) => void;
};

function Toolbar({ api, playhead, isPianoRoll, setIsPianoRoll }: ToolbarProps) {
  return (
    <div role="toolbar" aria-label={api.text.find('title')} className="rbs-tool-row">
      <button
        type="button"
        aria-pressed={isPianoRoll}
        onClick={() => {
          setIsPianoRoll(!isPianoRoll);
        }}
      >
        {api.text.find('pianoRoll')}
      </button>
      <button type="button" aria-pressed={playhead.isFollowing} onClick={playhead.follow}>
        {api.text.find('follow')}
      </button>
    </div>
  );
}

type ScoreAreaProps = {
  api: PluginApi;
  playhead: Playhead;
  isPianoRoll: boolean;
  liveScore: ReturnType<typeof useLiveScore>;
};

// Clicking a note, or Enter on it, shows the block that played it in the editor (11 §6.4).
function showNoteBlock(api: PluginApi, target: EventTarget): void {
  const note = target instanceof Element ? target.closest(NOTE) : null;
  const block = note?.getAttribute('data-block') ?? null;
  if (block !== null) api.tools.showBlock(block);
}

// The score scrolls both ways; time flows left to right in every language, as sheet music is written.
function ScoreArea({ api, playhead, isPianoRoll, liveScore }: ScoreAreaProps) {
  const { score, changes } = liveScore;
  const noteKeys = useNoteKeys(playhead.scrollRef);
  const width = timelineWidth(score);
  return (
    <div
      ref={playhead.scrollRef}
      className="live-score-scroll"
      dir="ltr"
      aria-label={api.text.find('title')}
      role="group"
      onScroll={playhead.onScroll}
      onFocus={noteKeys.onFocus}
      onClick={(event) => {
        showNoteBlock(api, event.target);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') showNoteBlock(api, event.target);
        else noteKeys.onKeyDown(event);
      }}
    >
      <div className="live-score-content" style={{ width: NAME_WIDTH + width }}>
        <ScoreRows
          api={api}
          score={score}
          changes={changes}
          width={width}
          isPianoRoll={isPianoRoll}
        />
        <div
          ref={playhead.playheadRef}
          className="live-score-playhead"
          style={{ left: NAME_WIDTH, transform: `translateX(${timeX(0)}px)` }}
        />
      </div>
    </div>
  );
}

/** The Live score: what the program plays and draws, as sheet music, while it runs (11 §6.4). */
export function LiveScoreView({ api }: ToolProps): ReactNode {
  const liveScore = useLiveScore(api);
  const playhead = usePlayhead(api);
  const [isPianoRoll, setIsPianoRoll] = useState(false);
  const isEmpty = liveScore.score.threads.every(
    (thread) => thread.notes.length + thread.moves.length === 0,
  );
  return (
    <div className="live-score rbs-tool-stack">
      <Toolbar
        api={api}
        playhead={playhead}
        isPianoRoll={isPianoRoll}
        setIsPianoRoll={setIsPianoRoll}
      />
      {isEmpty && <p className="live-score-empty">{api.text.find('empty')}</p>}
      <ScoreArea api={api} playhead={playhead} isPianoRoll={isPianoRoll} liveScore={liveScore} />
    </div>
  );
}

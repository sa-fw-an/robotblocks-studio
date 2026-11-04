import { useRef } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { timelineWidth, timeX } from '../timeline';
import type { PickedNote } from './note-actions';
import { NumberBox } from './number-box';
import { ScoreRows } from './score-rows';
import { useChangedMarks } from './use-changed-marks';
import { NAME_WIDTH } from './staff-name';
import type { useLiveScore } from './use-live-score';
import { useNumberBox } from './use-number-box';
import type { Playhead } from './use-playhead';
import { useScoreInput } from './use-score-input';

type ScoreAreaProps = {
  api: PluginApi;
  playhead: Playhead;
  zoom: number;
  isPianoRoll: boolean;
  isEditing: boolean;
  liveScore: ReturnType<typeof useLiveScore>;
  say: (words: string) => void;
  onPick: (picked: PickedNote | null) => void;
};

// The playhead moves on every screen frame without React, through its ref.
function PlayheadLine({ playhead }: { playhead: Playhead }) {
  return (
    <div
      ref={playhead.playheadRef}
      className="live-score-playhead"
      style={{ left: NAME_WIDTH, transform: `translateX(${timeX(0)}px)` }}
    />
  );
}

// The number box shows over its move only while it is open.
function OpenNumberBox(props: { api: PluginApi; numberBox: ReturnType<typeof useNumberBox> }) {
  const { box, write, close } = props.numberBox;
  if (box === null) return null;
  return <NumberBox api={props.api} box={box} write={write} close={close} />;
}

/** The score itself: every thread's staves and the playhead. It scrolls both ways; time flows left to right in every language, as sheet music is written. */
export function ScoreArea(props: ScoreAreaProps) {
  const { api, playhead, zoom, isPianoRoll, isEditing, liveScore, say, onPick } = props;
  const { score, changes } = liveScore;
  const contentRef = useRef<HTMLDivElement>(null);
  const numberBox = useNumberBox(api, contentRef, say, zoom);
  const { scrollRef } = playhead;
  const parts = { scrollRef, say, openNumbers: numberBox.open, onPick, zoom, isEditing };
  const input = useScoreInput(api, parts);
  useChangedMarks(playhead.scrollRef, score.changedBlocks);
  const width = timelineWidth(score);
  return (
    <div
      ref={playhead.scrollRef}
      className="live-score-scroll"
      data-mode={isEditing ? 'edit' : 'view'}
      dir="ltr"
      aria-label={api.text.find('title')}
      role="group"
      onScroll={playhead.onScroll}
      {...input}
    >
      <div
        ref={contentRef}
        className="live-score-content"
        style={{ width: NAME_WIDTH + width, zoom }}
      >
        <ScoreRows
          api={api}
          score={score}
          changes={changes}
          width={width}
          isPianoRoll={isPianoRoll}
        />
        <PlayheadLine playhead={playhead} />
        <OpenNumberBox api={api} numberBox={numberBox} />
      </div>
    </div>
  );
}

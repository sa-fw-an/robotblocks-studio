import { useRef } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { LiveScore } from '../live-score';
import { timelineWidth, timeX } from '../timeline';
import { CondensedRows } from './condensed-rows';
import type { PickedNote } from './note-actions';
import { ScrollEdgeContext, useScrollEdge } from './key-in-force';
import { NumberBox } from './number-box';
import { ScoreRows } from './score-rows';
import { useChangedMarks } from './use-changed-marks';
import { useFirstRowFloor } from './use-first-row-floor';
import { NAME_WIDTH } from './staff-name';
import type { useLiveScore } from './use-live-score';
import { useNumberBox } from './use-number-box';
import type { Playhead } from './use-playhead';
import { useScoreInput } from './use-score-input';
import { STEP_PIXELS } from '../staff-layout';

type ScoreAreaProps = {
  api: PluginApi;
  playhead: Playhead;
  zoom: number;
  isPianoRoll: boolean;
  isEditing: boolean;
  isCondensed: boolean;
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

type DrawingProps = {
  api: PluginApi;
  isPianoRoll: boolean;
  isCondensed: boolean;
  score: LiveScore;
  changes: number;
  width: number;
};

// Separate parts draws each thread's staves; Condensed, every pitched part on one grand staff.
function ScoreDrawing({ api, isPianoRoll, isCondensed, score, changes, width }: DrawingProps) {
  if (isCondensed) {
    return <CondensedRows api={api} score={score} changes={changes} width={width} />;
  }
  return (
    <ScoreRows api={api} score={score} changes={changes} width={width} isPianoRoll={isPianoRoll} />
  );
}

/** The room left under the last staff: about one staff's height, so the score never feels cramped. */
export const ROOM_BELOW_PIXELS = 8 * STEP_PIXELS;

/** The score itself: every thread's staves and the playhead. Its frame is only as big as the music, up to the window's room, then it scrolls both ways; time flows left to right in every language, as sheet music is written. */
export function ScoreArea(props: ScoreAreaProps) {
  const { api, playhead, zoom, isEditing, liveScore } = props;
  const { score, changes } = liveScore;
  const contentRef = useRef<HTMLDivElement>(null);
  const numberBox = useNumberBox(api, contentRef, props.say, zoom);
  const input = useScoreInput(api, {
    ...props,
    scrollRef: playhead.scrollRef,
    openNumbers: numberBox.open,
  });
  useChangedMarks(playhead.scrollRef, score.changedBlocks);
  useFirstRowFloor(playhead.scrollRef, ROOM_BELOW_PIXELS * zoom);
  const scrollEdge = useScrollEdge(playhead.scrollRef, zoom);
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
        style={{ width: NAME_WIDTH + width, zoom, paddingBottom: ROOM_BELOW_PIXELS }}
      >
        <ScrollEdgeContext value={scrollEdge}>
          <ScoreDrawing {...props} score={score} changes={changes} width={width} />
        </ScrollEdgeContext>
        <PlayheadLine playhead={playhead} />
        <OpenNumberBox api={api} numberBox={numberBox} />
      </div>
    </div>
  );
}

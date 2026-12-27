import type { BlockId } from '@rbs/plugin-api';
import type { ReactNode, RefObject } from 'react';
import { rulerMarks } from '../layout';
import type { Span } from '../layout';
import { findBox } from '../read-rows';
import type { Row } from '../read-rows';
import { nameOfRow } from './box-words';
import { PartBox } from './part-box';
import { useBoxDrag } from './use-box-drag';
import type { Timeline } from './use-timeline';

type SongGridProps = {
  timeline: Timeline;
  scroller: RefObject<HTMLDivElement | null>;
  playhead: RefObject<HTMLDivElement | null>;
  pixelsPerSecond: number;
};

type RowProps = SongGridProps & {
  row: Row;
  spans: readonly Span[];
  index: number;
  drag: ReturnType<typeof useBoxDrag>;
  // The one box Tab reaches; arrow keys go on from there.
  tabStop: BlockId | undefined;
};

function EmptyRow({ timeline, row, tabStop }: RowProps): ReactNode {
  const choose = () => {
    if (timeline.chosen !== row.start) timeline.choose(row.start);
  };
  return (
    <div
      role="gridcell"
      className="song-timeline-nothing"
      aria-selected={timeline.chosen === row.start}
      tabIndex={tabStop === row.start ? 0 : -1}
      onFocus={choose}
      onClick={choose}
    >
      {timeline.api.text.find('emptyRow')}
    </div>
  );
}

function SongRow(props: RowProps): ReactNode {
  const { timeline, row, spans, index, pixelsPerSecond, drag, tabStop } = props;
  const chosen = findBox([row], timeline.chosen)?.box;
  const { landing, moving } = drag;
  return (
    <div role="row" className="song-timeline-row">
      <div role="rowheader" className="song-timeline-row-name">
        {nameOfRow(timeline.api, timeline.project, row.start, index)}
      </div>
      <div role="presentation" className="song-timeline-lane">
        {spans.length === 0 && <EmptyRow {...props} />}
        {spans.map((span) => (
          <PartBox
            key={span.box.id}
            {...{ timeline, span, pixelsPerSecond }}
            isChosen={chosen === span.box}
            isTabStop={tabStop === span.box.id}
            movedBy={
              moving !== undefined && span.box.blocks.includes(moving.id)
                ? moving.movedBy
                : undefined
            }
            press={(event) => {
              drag.start(event, span.box.id);
            }}
          />
        ))}
        {landing?.start === row.start && (
          <div
            className="song-timeline-landing"
            style={{ left: landing.at * pixelsPerSecond }}
            aria-hidden
          />
        )}
      </div>
    </div>
  );
}

function Ruler({ timeline, pixelsPerSecond }: SongGridProps): ReactNode {
  const { times, end } = timeline;
  return (
    <div className="song-timeline-ruler" aria-hidden>
      {rulerMarks(times?.bars ?? [], end, pixelsPerSecond).map(({ at, label }) => (
        <span key={at} style={{ left: at * pixelsPerSecond }}>
          {label}
        </span>
      ))}
    </div>
  );
}

function tabStopOf({ rows, chosen }: Timeline): BlockId | undefined {
  const row = rows.find(({ start }) => start === chosen);
  const box = findBox(rows, chosen)?.box ?? (row ?? rows[0])?.boxes[0];
  return box?.id ?? (row ?? rows[0])?.start;
}

/** The song from left to right: the bars on top, and a row of boxes for each Start. It scrolls sideways in its own frame. */
export function SongGrid(props: SongGridProps): ReactNode {
  const { timeline, scroller, playhead, pixelsPerSecond } = props;
  const drag = useBoxDrag({ timeline, scroller, pixelsPerSecond });
  const tabStop = tabStopOf(timeline);
  return (
    <div ref={scroller} className="song-timeline-scroller" dir="ltr">
      <div className="song-timeline-song" style={{ width: timeline.end * pixelsPerSecond }}>
        <Ruler {...props} />
        <div role="grid" aria-label={timeline.api.text.find('song')}>
          {timeline.rows.map((row, index) => (
            <SongRow
              key={row.start}
              {...props}
              {...{ row, index, drag, tabStop }}
              spans={timeline.spans[index] ?? []}
            />
          ))}
        </div>
        <div ref={playhead} className="song-timeline-playhead" aria-hidden hidden />
      </div>
    </div>
  );
}

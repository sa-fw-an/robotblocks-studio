import {
  Icon,
  IconButton,
  useKeepFocus,
  ToolPlayActions,
  ToolStatusLine,
  useIsRunning,
} from '@rbs/plugin-api';
import type { ToolProps } from '@rbs/plugin-api';
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { Span } from '../layout';
import { findBox } from '../read-rows';
import { AddPart } from './add-part';
import { addPartToSong, makePartOf, startFirstSong } from './box-actions';
import { nameOfBox, wordsOf } from './box-words';
import { ChosenBox } from './chosen-box';
import { SongGrid } from './song-grid';
import './song-timeline.css';
import { useGridKeys } from './use-grid-keys';
import { usePlayhead } from './use-playhead';
import { useTimeline } from './use-timeline';
import type { Notice, Timeline } from './use-timeline';
import { useZoom } from './use-zoom';
import type { Zoom } from './use-zoom';

/** Says what to do next when there is nothing to show, with the button that does it. */
function NextThing(props: {
  timeline: Timeline;
  words: string;
  button: string;
  act: () => void;
}): ReactNode {
  const { focusNext } = props.timeline;
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusNext.current) button.current?.focus();
    focusNext.current = false;
  }, [focusNext]);
  return (
    <div className="rbs-tool-empty">
      <Icon name="songParts" />
      <p>{props.words}</p>
      <button ref={button} type="button" onClick={props.act}>
        {props.button}
      </button>
    </div>
  );
}

function ZoomButtons({ timeline, zoom }: { timeline: Timeline; zoom: Zoom }): ReactNode {
  const words = (key: string) => timeline.api.text.find(`zoom.${key}`);
  const group = useRef<HTMLDivElement>(null);
  useKeepFocus(group);
  return (
    <div ref={group} role="group" aria-label={words('label')} className="song-timeline-zoom">
      <IconButton
        icon="minus"
        label={words('out')}
        isDisabled={!zoom.canZoomOut}
        onClick={zoom.zoomOut}
      />
      <Icon name="search" />
      <IconButton
        icon="plus"
        label={words('in')}
        isDisabled={!zoom.canZoomIn}
        onClick={zoom.zoomIn}
      />
    </div>
  );
}

// A song that is only loose blocks has nothing to move yet, so the tool says how to begin.
function OnePile({ timeline, first }: { timeline: Timeline; first: Span }): ReactNode {
  const { api } = timeline;
  return (
    <div className="song-timeline-pile">
      <p>{api.text.find('pile.words')}</p>
      <button
        type="button"
        onClick={() => {
          makePartOf(timeline, first.box.id);
        }}
      >
        {api.text.find('actions.makePart')}
      </button>
    </div>
  );
}

function Song({ timeline, isPlaying }: { timeline: Timeline; isPlaying: boolean }): ReactNode {
  const { api, spans, end, chosen } = timeline;
  const scroller = useRef<HTMLDivElement>(null);
  const playhead = useRef<HTMLDivElement>(null);
  const all = spans.flat();
  const [first] = all;
  const found = all.find(({ box }) => box.blocks.some((id) => id === chosen));
  const zoom = useZoom(scroller, end, spans, found);
  const { pixelsPerSecond } = zoom;
  usePlayhead(api, { scroller, playhead }, { isPlaying, zoom: pixelsPerSecond, end });
  const { pressKey, focusChosen } = useGridKeys(timeline, scroller);
  const isOnePile = all.every(({ box }) => box.parts.length === 0);
  return (
    <div className="song-timeline">
      <div className="song-timeline-bar">
        <AddPart timeline={timeline} />
        <ZoomButtons timeline={timeline} zoom={zoom} />
      </div>
      <div onKeyDown={pressKey}>
        <SongGrid {...{ timeline, scroller, playhead, pixelsPerSecond }} />
      </div>
      {found !== undefined && (
        <ChosenBox timeline={timeline} span={found} focusChosen={focusChosen} />
      )}
      {found === undefined && isOnePile && first !== undefined && (
        <OnePile timeline={timeline} first={first} />
      )}
    </div>
  );
}

function Work({ timeline, isPlaying }: { timeline: Timeline; isPlaying: boolean }): ReactNode {
  const { api, times, rows, spans } = timeline;
  const words = (key: string) => api.text.find(key);
  if (times === undefined) return <p className="song-timeline-reading">{words('reading')}</p>;
  if (rows.length === 0) {
    return (
      <NextThing
        timeline={timeline}
        words={words('noStart.words')}
        button={words('noStart.button')}
        act={() => {
          startFirstSong(timeline);
        }}
      />
    );
  }
  if (spans.flat().length === 0) {
    return (
      <NextThing
        timeline={timeline}
        words={words('noParts.words')}
        button={words('noParts.button')}
        act={() => {
          timeline.focusNext.current = true;
          addPartToSong(timeline);
        }}
      />
    );
  }
  return <Song timeline={timeline} isPlaying={isPlaying} />;
}

function statusOf({ api, notice, times, rows, spans, chosen }: Timeline): Notice {
  if (notice !== undefined) return notice;
  if (spans.flat().length === 0) return { words: '' };
  if (times?.hasFailed === true) return { words: api.text.find('status.failed'), isProblem: true };
  const box = findBox(rows, chosen)?.box;
  if (box === undefined) return { words: api.text.find('status.choose') };
  if (box.isLast) return { words: wordsOf(api, 'done.staysLast', { name: nameOfBox(api, box) }) };
  const isTouch = matchMedia('(pointer: coarse)').matches;
  return { words: api.text.find(isTouch ? 'status.drag' : 'status.move') };
}

/** The Song timeline tool: the song from left to right, with each part as a box to move, repeat, copy and name. */
export function TimelineView({ api, toolWindow }: ToolProps): ReactNode {
  const timeline = useTimeline({ api, toolWindow });
  const isPlaying = useIsRunning(api);
  const undo = {
    ...{ name: 'undo', label: api.text.find('undo'), icon: 'undo' as const },
    isDisabled: !api.tools.canUndo(),
    act: () => {
      timeline.tell(undefined);
      api.tools.undo();
    },
  };
  return (
    <div className="rbs-tool-recipe">
      <ToolPlayActions
        api={api}
        words={{ play: api.text.find('play'), stop: api.text.find('stop') }}
        isDisabled={timeline.rows.length === 0}
        others={[undo]}
      />
      <div className="rbs-tool-recipe-body">
        <Work timeline={timeline} isPlaying={isPlaying} />
      </div>
      <ToolStatusLine {...statusOf(timeline)} />
    </div>
  );
}

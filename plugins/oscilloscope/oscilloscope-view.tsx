import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon, ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ThreadId, ToolProps } from '@rbs/plugin-api';
import { TurtleChooser } from './turtle-chooser';
import { useBoxSize } from './use-box-size';
import type { BoxSize } from './use-box-size';
import { useWaveDrawing } from './use-wave-drawing';
import { ViewControls } from './view-controls';
import { DEFAULT_ZOOM } from './wave-points';
import './oscilloscope.css';

// Before the box is measured, and in tests with no layout, a canvas has this size.
const SMALLEST_CANVAS: BoxSize = { width: 200, height: 60 };
// The waves share the box's height, less the gap between each.
const GAP_PIXELS = 6;

function canvasSize(box: BoxSize, count: number): BoxSize {
  const width = Math.max(SMALLEST_CANVAS.width, Math.round(box.width));
  const shared = (box.height - GAP_PIXELS * (count - 1)) / count;
  return { width, height: Math.max(SMALLEST_CANVAS.height, Math.round(shared)) };
}

// One canvas per thread, stacked, each its share of the box's height. Its pixels match its size, so lines stay sharp.
function WaveCanvases({ api, threads, box }: { api: PluginApi; threads: number[]; box: BoxSize }) {
  if (threads.length === 0) {
    return (
      <div className="rbs-tool-empty">
        <Icon name="wave" />
        <p>{api.text.find('noSound')}</p>
      </div>
    );
  }
  const size = canvasSize(box, threads.length);
  return threads.map((thread) => (
    <canvas
      key={thread}
      data-thread={thread}
      role="img"
      aria-label={api.text.find('wave').replace('{thread}', String(thread))}
      width={size.width}
      height={size.height}
    />
  ));
}

/** The Oscilloscope tool: the shape of each thread's sound now, one wave per turtle or the one picked, with zoom and pause. */
export function OscilloscopeView({ api }: ToolProps): ReactNode {
  const find = (key: string) => api.text.find(key);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [isPaused, setIsPaused] = useState(false);
  const [hasNoStart, setHasNoStart] = useState(false);
  const [picked, setPicked] = useState<ThreadId>();
  const boxRef = useRef<HTMLDivElement>(null);
  const size = useBoxSize(boxRef);
  const threads = useWaveDrawing(api, { boxRef, size, zoom, isPaused, chosen: picked });
  // A turtle picked in an earlier run may not sound in this one: then all show.
  const chosen = threads.find((thread) => thread === picked);
  const shown = chosen === undefined ? threads : [chosen];
  const play = () => {
    void api.tools.play().then((isPlaying) => {
      setHasNoStart(!isPlaying);
    });
  };
  return (
    <div className="rbs-tool-recipe">
      <ToolActions main={{ name: 'play', label: find('play'), icon: 'play', act: play }} />
      <div className="rbs-tool-recipe-body oscilloscope-body">
        <div className="oscilloscope-controls">
          <TurtleChooser api={api} threads={threads} chosen={chosen} choose={setPicked} />
          <ViewControls {...{ api, zoom, setZoom, isPaused, setIsPaused }} />
        </div>
        <div ref={boxRef} className="oscilloscope-waves">
          <WaveCanvases api={api} threads={shown} box={size} />
        </div>
      </div>
      <ToolStatusLine
        words={find(hasNoStart ? 'noStart' : 'turtles').replace('{count}', String(threads.length))}
      />
    </div>
  );
}

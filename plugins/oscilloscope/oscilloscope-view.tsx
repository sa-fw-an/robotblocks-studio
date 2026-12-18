import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon, ToolActions, ToolStatusLine } from '@rbs/plugin-api';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { useBoxSize } from './use-box-size';
import type { BoxSize } from './use-box-size';
import { useWaveDrawing } from './use-wave-drawing';
import { DEFAULT_ZOOM, zoomIn, zoomOut } from './wave-points';
import './oscilloscope.css';

// Before the box is measured, and in tests with no layout, a canvas has this size.
const SMALLEST_CANVAS: BoxSize = { width: 200, height: 60 };
// The waves share the box's height, less the gap between each.
const GAP_PIXELS = 6;

type ZoomProps = {
  api: PluginApi;
  zoom: number;
  setZoom: (zoom: number) => void;
  isPaused: boolean;
  setIsPaused: (isPaused: boolean) => void;
};

type ZoomButtonProps = {
  label: string;
  icon: 'minus' | 'plus';
  isDisabled: boolean;
  act: () => void;
};

function ZoomButton({ label, icon, isDisabled, act }: ZoomButtonProps): ReactNode {
  return (
    <button
      type="button"
      className="rbs-tool-quiet"
      aria-label={label}
      data-tip={label}
      disabled={isDisabled}
      onClick={act}
    >
      <Icon name={icon} />
    </button>
  );
}

// Zoom out, how far it is zoomed, zoom in, and Pause, which keeps the picture still to look at.
function ViewControls({ api, zoom, setZoom, isPaused, setIsPaused }: ZoomProps): ReactNode {
  const find = (key: string) => api.text.find(key);
  return (
    <div className="oscilloscope-controls">
      <ZoomButton
        label={find('zoomOut')}
        icon="minus"
        isDisabled={zoom <= 1}
        act={() => {
          setZoom(zoomOut(zoom));
        }}
      />
      <output className="oscilloscope-zoom">
        {find('zoomShown').replace('{zoom}', zoom.toFixed(1))}
      </output>
      <ZoomButton
        label={find('zoomIn')}
        icon="plus"
        isDisabled={false}
        act={() => {
          setZoom(zoomIn(zoom));
        }}
      />
      <button
        type="button"
        aria-pressed={isPaused}
        onClick={() => {
          setIsPaused(!isPaused);
        }}
      >
        <Icon name="pause" />
        {find('pause')}
      </button>
    </div>
  );
}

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
      role="img"
      aria-label={api.text.find('wave').replace('{thread}', String(thread))}
      width={size.width}
      height={size.height}
    />
  ));
}

/** The Oscilloscope tool: the shape of each thread's sound now, one wave per turtle, with zoom and pause. */
export function OscilloscopeView({ api }: ToolProps): ReactNode {
  const find = (key: string) => api.text.find(key);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [isPaused, setIsPaused] = useState(false);
  const [hasNoStart, setHasNoStart] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const size = useBoxSize(boxRef);
  const threads = useWaveDrawing(api, { boxRef, size, zoom, isPaused });
  const play = () => {
    void api.tools.play().then((isPlaying) => {
      setHasNoStart(!isPlaying);
    });
  };
  return (
    <div className="rbs-tool-recipe">
      <ToolActions main={{ name: 'play', label: find('play'), icon: 'play', act: play }} />
      <div className="rbs-tool-recipe-body oscilloscope-body">
        <ViewControls {...{ api, zoom, setZoom, isPaused, setIsPaused }} />
        <div ref={boxRef} className="oscilloscope-waves">
          <WaveCanvases api={api} threads={threads} box={size} />
        </div>
      </div>
      <ToolStatusLine
        words={find(hasNoStart ? 'noStart' : 'turtles').replace('{count}', String(threads.length))}
      />
    </div>
  );
}

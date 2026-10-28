import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { useWaveDrawing } from './use-wave-drawing';
import type { WaveDrawing } from './use-wave-drawing';
import { DEFAULT_ZOOM, zoomIn, zoomOut } from './wave-points';

const TOOL_STYLE: CSSProperties = { display: 'grid', gap: 12, padding: 12 };
const ROW_STYLE: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 8 };
const WAVES_STYLE: CSSProperties = { display: 'grid', gap: 4 };
// The canvases share this size and the page scales them to the window's width.
const CANVAS_WIDTH = 600;
const CANVAS_HEIGHT = 240;
const CANVAS_STYLE: CSSProperties = {
  width: '100%',
  height: 'auto',
  borderRadius: 'var(--rbs-radius-control)',
  border: '1px solid var(--ui-border)',
};

type ScopeButtonsProps = {
  api: PluginApi;
  zoom: number;
  setZoom: (zoom: number) => void;
  isPaused: boolean;
  setIsPaused: (isPaused: boolean) => void;
};

function ScopeButtons({ api, zoom, setZoom, isPaused, setIsPaused }: ScopeButtonsProps) {
  return (
    <div role="toolbar" aria-label={api.text.find('title')} style={ROW_STYLE}>
      <button
        type="button"
        onClick={() => {
          setZoom(zoomIn(zoom));
        }}
      >
        {api.text.find('zoomIn')}
      </button>
      <button
        type="button"
        disabled={zoom <= 1}
        onClick={() => {
          setZoom(zoomOut(zoom));
        }}
      >
        {api.text.find('zoomOut')}
      </button>
      <button
        type="button"
        aria-pressed={isPaused}
        onClick={() => {
          setIsPaused(!isPaused);
        }}
      >
        {api.text.find('pause')}
      </button>
    </div>
  );
}

// One canvas per thread, stacked like v3's, each its share of the drawing height.
function WaveCanvases({ api, drawing }: { api: PluginApi; drawing: WaveDrawing }) {
  const { threads, boxRef } = drawing;
  if (threads.length === 0) return <p>{api.text.find('noSound')}</p>;
  return (
    <div ref={boxRef} style={WAVES_STYLE}>
      {threads.map((thread) => (
        <canvas
          key={thread}
          role="img"
          aria-label={api.text.find('wave').replace('{thread}', String(thread))}
          width={CANVAS_WIDTH}
          height={Math.round(CANVAS_HEIGHT / threads.length)}
          style={CANVAS_STYLE}
        />
      ))}
    </div>
  );
}

/** The Oscilloscope tool: the shape of each thread's sound now, one wave per turtle, with zoom and pause, as v3's oscilloscope. */
export function OscilloscopeView({ api }: ToolProps): ReactNode {
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [isPaused, setIsPaused] = useState(false);
  const drawing = useWaveDrawing(api, zoom, isPaused);
  return (
    <div style={TOOL_STYLE}>
      <ScopeButtons
        api={api}
        zoom={zoom}
        setZoom={setZoom}
        isPaused={isPaused}
        setIsPaused={setIsPaused}
      />
      <WaveCanvases api={api} drawing={drawing} />
    </div>
  );
}

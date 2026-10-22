import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { useWaveDrawing } from './use-wave-drawing';
import { DEFAULT_ZOOM, zoomIn, zoomOut } from './wave-points';

const TOOL_STYLE: CSSProperties = { display: 'grid', gap: 12, padding: 12 };
const ROW_STYLE: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 8 };
// The canvas draws at this size and the page scales it to the window's width.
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

/** The Oscilloscope tool: the shape of the sound being heard now, with zoom and pause, as v3's oscilloscope. */
export function OscilloscopeView({ api }: ToolProps): ReactNode {
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [isPaused, setIsPaused] = useState(false);
  const canvasRef = useWaveDrawing(api, zoom, isPaused);
  return (
    <div style={TOOL_STYLE}>
      <ScopeButtons
        api={api}
        zoom={zoom}
        setZoom={setZoom}
        isPaused={isPaused}
        setIsPaused={setIsPaused}
      />
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={api.text.find('wave')}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        style={CANVAS_STYLE}
      />
    </div>
  );
}

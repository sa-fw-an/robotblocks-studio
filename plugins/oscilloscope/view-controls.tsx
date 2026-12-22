import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { zoomIn, zoomOut } from './wave-points';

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

/** Zoom out, how far it is zoomed, zoom in, and Pause, which keeps the picture still to look at. */
export function ViewControls({ api, zoom, setZoom, isPaused, setIsPaused }: ZoomProps): ReactNode {
  const find = (key: string) => api.text.find(key);
  return (
    <>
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
    </>
  );
}

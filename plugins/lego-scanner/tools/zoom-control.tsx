import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import { LARGEST_ZOOM, SMALLEST_ZOOM } from '../zoom-picture';
import type { Scanner } from './use-scanner';

// The + and − buttons move the zoom by this much; the slider moves in smaller steps.
const BUTTON_STEP = 10;
const SLIDER_STEP = 5;

type PartProps = { api: PluginApi; scanner: Scanner };

// Zoom out with a step of −10, zoom in with +10. The zoom is kept inside its range, so 15% zooms out to 10%.
function ZoomStep({ api, scanner, step }: PartProps & { step: number }): ReactNode {
  const isIn = step > 0;
  const label = api.text.find(isIn ? 'zoomIn' : 'zoomOut');
  const isAtEnd = isIn ? scanner.zoom >= LARGEST_ZOOM : scanner.zoom <= SMALLEST_ZOOM;
  return (
    <button
      type="button"
      className="rbs-tool-quiet"
      aria-label={label}
      data-tip={label}
      disabled={scanner.seen === undefined || isAtEnd}
      onClick={() => {
        scanner.changeZoom(scanner.zoom + step);
      }}
    >
      <Icon name={isIn ? 'plus' : 'minus'} />
    </button>
  );
}

type ZoomSliderProps = { label: string; shown: string; scanner: Scanner };

function ZoomSlider({ label, shown, scanner }: ZoomSliderProps): ReactNode {
  return (
    <input
      type="range"
      aria-label={label}
      aria-valuetext={shown}
      min={SMALLEST_ZOOM}
      max={LARGEST_ZOOM}
      step={SLIDER_STEP}
      value={scanner.zoom}
      disabled={scanner.seen === undefined}
      onChange={(event) => {
        scanner.changeZoom(Number(event.target.value));
      }}
    />
  );
}

/** Zoom out, a slider from 10% to 300%, zoom in, and the zoom in percent. The grid reads the picture as zoomed. */
export function ZoomControl({ api, scanner }: PartProps): ReactNode {
  const label = api.text.find('zoom');
  const shown = api.text.find('zoomShown').replace('{zoom}', String(scanner.zoom));
  return (
    <div className="lego-scanner-zoom" role="group" aria-label={label}>
      <span className="rbs-tool-heading">{label}</span>
      <ZoomStep api={api} scanner={scanner} step={-BUTTON_STEP} />
      <ZoomSlider label={label} shown={shown} scanner={scanner} />
      <ZoomStep api={api} scanner={scanner} step={BUTTON_STEP} />
      <span className="lego-scanner-zoom-shown">{shown}</span>
    </div>
  );
}

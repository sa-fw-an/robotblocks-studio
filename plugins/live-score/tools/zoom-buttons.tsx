import { IconButton } from '@rbs/plugin-api';
import { MAX_ZOOM, MIN_ZOOM, zoomPercent } from '../zoom';
import type { Zoom } from './use-zoom';

/** −, the zoom in percent (a press puts it back to 100%), and +, in one framed group. */
export function ZoomButtons({ zoom, words }: { zoom: Zoom; words: (key: string) => string }) {
  const percent = `${String(zoomPercent(zoom.level))}%`;
  return (
    <div role="group" aria-label={words('zoom.label')} className="live-score-zoom">
      <IconButton
        icon="minus"
        label={words('zoom.out')}
        isDisabled={zoom.level <= MIN_ZOOM}
        onClick={zoom.zoomOut}
      />
      <button
        type="button"
        className="live-score-zoom-reset"
        aria-label={words('zoom.reset').replace('{percent}', percent)}
        onClick={zoom.reset}
      >
        {percent}
      </button>
      <IconButton
        icon="plus"
        label={words('zoom.in')}
        isDisabled={zoom.level >= MAX_ZOOM}
        onClick={zoom.zoomIn}
      />
    </div>
  );
}

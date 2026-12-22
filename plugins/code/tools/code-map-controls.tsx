import type { ReactNode } from 'react';
import { IconButton } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { MapZoom } from './use-map-zoom';

function ZoomButtons({ api, zoom }: { api: PluginApi; zoom: MapZoom }): ReactNode {
  const find = (key: string) => api.text.find(`map.zoom.${key}`);
  const percent = `${String(Math.round(zoom.level * 100))}%`;
  return (
    <div role="group" aria-label={find('label')} className="code-map-zoom">
      <IconButton
        icon="minus"
        label={find('out')}
        isDisabled={!zoom.canZoomOut}
        onClick={zoom.zoomOut}
      />
      <button
        type="button"
        className="code-map-zoom-reset"
        aria-label={find('reset').replace('{percent}', percent)}
        onClick={zoom.reset}
      >
        {percent}
      </button>
      <IconButton
        icon="plus"
        label={find('in')}
        isDisabled={!zoom.canZoomIn}
        onClick={zoom.zoomIn}
      />
    </div>
  );
}

type ControlsProps = {
  api: PluginApi;
  search: string;
  setSearch: (search: string) => void;
  zoom: MapZoom;
};

/** The box that filters the map by name, and the zoom buttons. */
export function CodeMapControls({ api, search, setSearch, zoom }: ControlsProps): ReactNode {
  const label = api.text.find('map.filter');
  return (
    <div className="code-map-controls">
      <input
        type="search"
        aria-label={label}
        placeholder={label}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
        }}
      />
      <ZoomButtons api={api} zoom={zoom} />
    </div>
  );
}

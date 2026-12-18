import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { Preview } from './use-preview';

/** The preview switch, and while changes are held, Apply and Cancel with a line that says it isn't applied yet. */
export function PreviewRow({ api, preview }: { api: PluginApi; preview: Preview }): ReactNode {
  const hasHeld = preview.held !== undefined;
  return (
    <div className="rbs-tool-row">
      <label className="rbs-tool-row">
        <input
          type="checkbox"
          checked={preview.isOn}
          onChange={(event) => {
            preview.turn(event.target.checked);
          }}
        />
        {api.text.find('preview.switch')}
      </label>
      {/* Always there, so a screen reader hears the words when changes are first held. */}
      <span className="temperament-held" aria-live="polite">
        {hasHeld ? api.text.find('preview.notApplied') : ''}
      </span>
      {hasHeld && (
        <>
          <button type="button" onClick={preview.apply}>
            {api.text.find('preview.apply')}
          </button>
          <button type="button" onClick={preview.discard}>
            {api.text.find('cancel')}
          </button>
        </>
      )}
    </div>
  );
}

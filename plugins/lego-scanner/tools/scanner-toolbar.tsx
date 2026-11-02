import { useRef } from 'react';
import type { ReactNode } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { findNotes } from '../grid-notes';
import type { Scanner } from './use-scanner';

// How many 1/8 notes wide the grid can be.
const COLUMN_CHOICES = [8, 16, 32];

type PartProps = { api: PluginApi; scanner: Scanner };

// A plain button opens the browser's file picker, so it looks like the tool's other buttons.
function ChoosePicture({ api, scanner }: PartProps): ReactNode {
  const picker = useRef<HTMLInputElement>(null);
  const label = api.text.find('choosePicture');
  return (
    <>
      <button type="button" onClick={() => picker.current?.click()}>
        {label}
      </button>
      <input
        ref={picker}
        type="file"
        accept="image/*"
        aria-label={label}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Cleared, so picking the same file again still counts.
          event.target.value = '';
          if (file !== undefined) void scanner.showFile(file);
        }}
      />
    </>
  );
}

// Shown only while the camera plugin is on, since the photo comes through its service.
function TakePhoto({ api, scanner }: PartProps): ReactNode {
  const { takePhoto } = scanner;
  if (takePhoto === undefined) return null;
  return (
    <button type="button" onClick={() => void takePhoto()}>
      {api.text.find('takePhoto')}
    </button>
  );
}

function ColumnChoice({ api, scanner }: PartProps): ReactNode {
  return (
    <label className="rbs-tool-row">
      {api.text.find('columns')}
      <select
        value={scanner.columnCount}
        onChange={(event) => {
          scanner.changeColumns(Number(event.target.value));
        }}
      >
        {COLUMN_CHOICES.map((count) => (
          <option key={count} value={count}>
            {count}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Choose a picture, take a photo, how many columns, Play or Stop, and Save as action. */
export function ScannerToolbar({ api, scanner }: PartProps): ReactNode {
  const { player } = scanner;
  const isPlaying = player.playingColumn !== undefined;
  const hasNotes = findNotes(scanner.cells).length > 0;
  return (
    <div role="toolbar" aria-label={api.text.find('title')} className="rbs-tool-row">
      <ChoosePicture api={api} scanner={scanner} />
      <TakePhoto api={api} scanner={scanner} />
      <ColumnChoice api={api} scanner={scanner} />
      <button
        type="button"
        disabled={!isPlaying && !hasNotes}
        onClick={isPlaying ? player.stop : scanner.play}
      >
        {api.text.find(isPlaying ? 'stop' : 'play')}
      </button>
      <button type="button" className="rbs-tool-main" disabled={!hasNotes} onClick={scanner.save}>
        {api.text.find('save')}
      </button>
    </div>
  );
}

import { useRef } from 'react';
import type { ReactNode } from 'react';
import type { PieceProps, PluginApi } from '@rbs/plugin-api';

// The kinds of file the asset store keeps (05 §12); the browser's picker shows only these. Data files are for data's load blocks.
const ACCEPTED = 'image/*,audio/*,.json,.txt';

/** Keeps a picked file in this browser and adds it to the project in one edit step, so one undo takes it away (05 §4). */
export async function addFile(api: PluginApi, file: File): Promise<void> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let asset;
  try {
    asset = await api.assets.store({ name: file.name, type: file.type, bytes });
  } catch {
    // The store refuses a file that is too big or of a kind it doesn't keep; the user hears why and can pick another.
    api.announce('add-file.refused', 'assertive');
    return;
  }
  const isInProject = api.program.read().assets.some((added) => added.id === asset.id);
  if (!isInProject) {
    api.program.apply({
      label: 'media.add-file.step',
      source: 'user',
      changes: [{ kind: 'addAsset', asset }],
      focus: [],
    });
  }
  api.announce('add-file.added');
}

// A picture with a plus, drawn with the text colour like the toolbar's other icons.
function AddFileIcon(): ReactNode {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none">
      <path
        d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h7"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="m4 17 5-5 4 4 2-2 5 5M18 3v6M15 6h6"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** A toolbar button that adds a picture, sound or data file to the project, for the blocks with a file slot to choose. */
export function AddFileButton({ api }: PieceProps): ReactNode {
  const inputRef = useRef<HTMLInputElement>(null);
  const label = api.text.find('add-file.label');
  // An icon with a tip, like the toolbar's other buttons, so it fits beside the title on a phone (09 §3.3).
  return (
    <>
      <button
        type="button"
        className="rbs-icon-button"
        aria-label={label}
        data-tip={label}
        onClick={() => {
          inputRef.current?.click();
        }}
      >
        <AddFileIcon />
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED}
        hidden
        aria-label={label}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file !== undefined) void addFile(api, file);
        }}
      />
    </>
  );
}

import type { ReactNode } from 'react';
import type { PieceProps, PluginApi } from '@rbs/plugin-api';

// The kinds of file the asset store keeps (05 §12); the browser's picker shows only these. Data files are for data's load blocks.
const ACCEPTED = 'image/*,audio/*,.json,.txt';

/** Keeps a picked file in this browser and adds it to the project in one edit step, so one undo takes it away (05 §4). */
export async function addFile(api: PluginApi, file: File): Promise<void> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  // The store refuses a file that is too big or of a kind it doesn't keep; the user hears why and can pick another.
  const asset = await api.assets
    .store({ name: file.name, type: file.type, bytes })
    .catch(() => undefined);
  if (asset === undefined) {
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

// The piece's file input, so its toolbar button and its More item both open the same browser picker.
let fileInput: HTMLInputElement | null = null;

/** Opens the browser's file picker: the piece's `act`, which its toolbar button and More item call (09 §3.2). */
export function pickFile(): void {
  fileInput?.click();
}

/** The add-file piece's view: the hidden file input. A picked file is added to the project. The base draws the button. */
export function AddFileInput({ api }: PieceProps): ReactNode {
  return (
    <input
      ref={(input) => {
        fileInput = input;
      }}
      type="file"
      accept={ACCEPTED}
      hidden
      aria-label={api.text.find('add-file.label')}
      onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file !== undefined) void addFile(api, file);
      }}
    />
  );
}

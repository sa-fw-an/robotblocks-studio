import { useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { Icon, ToolActions, ToolChoices } from '@rbs/plugin-api';
import type { PluginApi, ToolAction } from '@rbs/plugin-api';
import { findNotes } from '../grid-notes';
import { downloadScan } from '../scan-image';
import { pitchLabel } from './note-grid';
import type { Scanner } from './use-scanner';
import { ZoomControl } from './zoom-control';

// How many 1/8 notes wide the grid can be.
const COLUMN_CHOICES = [8, 16, 32];

type PartProps = { api: PluginApi; scanner: Scanner };

// While the camera plugin is on: Live camera starts the live video, and while it is live, Capture keeps a frame.
function cameraAction(api: PluginApi, scanner: Scanner): ToolAction | undefined {
  const { live } = scanner;
  if (live.isLive) {
    return {
      name: 'capture',
      label: api.text.find('capture'),
      icon: 'camera',
      act: scanner.capture,
    };
  }
  const { start } = live;
  if (start === undefined) return undefined;
  return {
    name: 'live',
    label: api.text.find('liveCamera'),
    icon: 'camera',
    act: () => void start(),
  };
}

// The bar's actions besides Play: save, a picture from a file, and the live camera.
function otherActions(api: PluginApi, scanner: Scanner, choosePicture: () => void): ToolAction[] {
  const find = (key: string) => api.text.find(key);
  const hasNotes = findNotes(scanner.cells).length > 0;
  const actions: ToolAction[] = [
    { name: 'save', label: find('save'), icon: 'blocks', isDisabled: !hasNotes, act: scanner.save },
    { name: 'choose', label: find('choosePicture'), icon: 'image', act: choosePicture },
  ];
  const camera = cameraAction(api, scanner);
  if (camera !== undefined) actions.push(camera);
  return actions;
}

// The ⋯ menu: Clear, and Save as .png file, drawn in the theme of the tool.
function moreActions(api: PluginApi, scanner: Scanner, tool: RefObject<HTMLElement | null>) {
  const hasNotes = findNotes(scanner.cells).length > 0;
  const download = async (element: HTMLElement) => {
    const rowNames = scanner.pitches.map((pitch) => pitchLabel(api, pitch));
    const drawing = { cells: scanner.cells, rowNames, picture: scanner.seen };
    await downloadScan(drawing, element, `${api.text.find('actionName')}.png`);
    scanner.say('downloaded');
  };
  const items: ToolAction[] = [
    {
      name: 'clear',
      label: api.text.find('clear'),
      icon: 'trash',
      isDisabled: !hasNotes,
      act: scanner.clear,
    },
    {
      name: 'png',
      label: api.text.find('downloadPng'),
      icon: 'download',
      act: () => {
        if (tool.current !== null) void download(tool.current);
      },
    },
  ];
  return { label: api.text.find('more'), items };
}

/** Play or Stop first, then Save as action, Choose a picture and Live camera (or Capture), then the ⋯ menu. */
export function ScannerToolbar({
  api,
  scanner,
  tool,
}: PartProps & { tool: RefObject<HTMLElement | null> }) {
  const picker = useRef<HTMLInputElement>(null);
  const { player } = scanner;
  const isPlaying = player.playingColumn !== undefined;
  const hasNotes = findNotes(scanner.cells).length > 0;
  return (
    <>
      <ToolActions
        main={{
          name: 'play',
          label: api.text.find(isPlaying ? 'stop' : 'play'),
          icon: isPlaying ? 'stop' : 'play',
          isDisabled: !isPlaying && !hasNotes,
          act: isPlaying ? player.stop : scanner.play,
        }}
        others={otherActions(api, scanner, () => picker.current?.click())}
        more={moreActions(api, scanner, tool)}
      />
      <input
        ref={picker}
        type="file"
        accept="image/*"
        aria-label={api.text.find('choosePicture')}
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

/** The eye dropper that picks the background, how many columns the grid has, and the picture's zoom. */
export function ColumnChoice({ api, scanner }: PartProps): ReactNode {
  return (
    <div className="lego-scanner-columns">
      <button
        type="button"
        className="lego-scanner-dropper"
        aria-pressed={scanner.isPicking}
        disabled={scanner.seen === undefined}
        onClick={() => {
          scanner.setIsPicking(!scanner.isPicking);
        }}
      >
        <Icon name="cursor" />
        {api.text.find('pickBackground')}
      </button>
      <span className="rbs-tool-heading">{api.text.find('columns')}</span>
      <ToolChoices
        label={api.text.find('columns')}
        choices={COLUMN_CHOICES.map((count) => ({ value: String(count), label: String(count) }))}
        chosen={String(scanner.columnCount)}
        onChoose={(count) => {
          scanner.changeColumns(Number(count));
        }}
      />
      <ZoomControl api={api} scanner={scanner} />
    </div>
  );
}

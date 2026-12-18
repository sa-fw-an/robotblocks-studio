import { useEffect, useLayoutEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import { ToolTile } from '../../tools/ToolHeader';
import type { PlacedTool, ToolParts } from '../../tools/ToolWindows';
import { fillWords } from '../language-files';
import { useLayoutSize } from '../layout-size';
import { listPieces } from '../piece-order';
import { useStageMemory } from '../use-stage-memory';
import { drawStageThumbnail } from './stage-thumbnail';
import { STAGE_ENTRY, toolEntries } from './tray-entries';
import type { TrayEntry } from './tray-entries';
import './tray.css';

// The thumbnail is drawn at twice its shown width, so it stays sharp on a fine screen.
const THUMBNAIL_WIDTH = 88;
// The run messages after which the thumbnail is drawn again, so it shows how the run ended.
const RUN_END_MESSAGES = ['run.stopped', 'run.finished'];

type WindowTrayProps = {
  parts: ToolParts;
  // The minimized tool windows.
  tools: PlacedTool[];
  // Above every tool window, so a maximized one never covers the tray.
  layer: number;
};

function windowOf(entry: TrayEntry): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-rbs-target="${entry.target}"]`);
}

// A window minimized with focus inside it hands focus to its new chip. A chip pressed to bring its window back
// hands focus to the window. Nothing else moves focus, so a page that opens with the tray full keeps it.
function useTrayFocus(entries: TrayEntry[], tray: RefObject<HTMLElement | null>) {
  const shownBefore = useRef(entries);
  const restoring = useRef<TrayEntry | undefined>(undefined);
  useLayoutEffect(() => {
    const before = shownBefore.current.map((entry) => entry.name);
    shownBefore.current = entries;
    for (const entry of entries) {
      if (before.includes(entry.name) || !windowOf(entry)?.contains(document.activeElement))
        continue;
      tray.current?.querySelector<HTMLElement>(`[data-tray-chip="${entry.name}"]`)?.focus();
    }
    const gone = restoring.current;
    if (gone === undefined || entries.some((entry) => entry.name === gone.name)) return;
    restoring.current = undefined;
    windowOf(gone)?.focus();
  });
  return (entry: TrayEntry) => {
    restoring.current = entry;
    entry.restore();
  };
}

// A small copy of the stage: drawn when the stage is minimized, and again each time a run ends.
function StageThumbnail({ api }: { api: PluginApi }): ReactNode {
  const thumbnail = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const draw = () => {
      if (thumbnail.current === null) return;
      drawStageThumbnail(thumbnail.current, document.getElementById('rbs-stage'));
    };
    draw();
    const stops = RUN_END_MESSAGES.map((name) => api.messages.on(name, draw));
    return () => {
      for (const stop of stops) stop();
    };
  }, [api]);
  return <canvas ref={thumbnail} className="rbs-tray-thumbnail" width={THUMBNAIL_WIDTH} />;
}

// The stage's chip, when the stage is minimized. Its picture comes from the stage piece's own canvases.
function useStageEntry(parts: ToolParts): { entry: TrayEntry; api: PluginApi } | undefined {
  const [memory, remember] = useStageMemory(parts.userSettings, useLayoutSize());
  const stagePiece = listPieces(parts.kernel.registry, 'stage')[0];
  if (stagePiece === undefined || memory.mode !== 'minimized') return undefined;
  const entry: TrayEntry = {
    name: STAGE_ENTRY,
    title: parts.findText('window.spaces.stage'),
    target: STAGE_ENTRY,
    icon: 'stage',
    color: undefined,
    restore: () => {
      remember({ ...memory, mode: 'card' });
    },
  };
  return { entry, api: parts.kernel.apiFor(stagePiece.plugin) };
}

type ChipProps = {
  entry: TrayEntry;
  findText: ToolParts['findText'];
  bringBack: (entry: TrayEntry) => void;
  children: ReactNode;
};

function TrayChip({ entry, findText, bringBack, children }: ChipProps) {
  return (
    <button
      type="button"
      className="rbs-tray-chip"
      data-tray-chip={entry.name}
      aria-label={fillWords(findText('window.tray.bringBack'), { name: entry.title })}
      onClick={() => {
        bringBack(entry);
      }}
    >
      {children}
      <span className="rbs-tray-name">{entry.title}</span>
    </button>
  );
}

/** The tray at the bottom of the workspace: a chip for each minimized window. A chip brings its window back. */
export function WindowTray({ parts, tools, layer }: WindowTrayProps): ReactNode {
  const tray = useRef<HTMLDivElement>(null);
  const stage = useStageEntry(parts);
  const tooled = toolEntries(tools, parts.findText, parts.store);
  const entries = stage === undefined ? tooled : [stage.entry, ...tooled];
  const bringBack = useTrayFocus(entries, tray);
  if (entries.length === 0) return null;
  const { findText } = parts;
  return (
    <div
      ref={tray}
      className="rbs-tray"
      role="group"
      aria-label={findText('window.tray.label')}
      style={{ zIndex: layer }}
    >
      {stage !== undefined && (
        <TrayChip entry={stage.entry} findText={findText} bringBack={bringBack}>
          <StageThumbnail api={stage.api} />
        </TrayChip>
      )}
      {tooled.map((entry) => (
        <TrayChip key={entry.name} entry={entry} findText={findText} bringBack={bringBack}>
          <ToolTile icon={entry.icon} color={entry.color} />
        </TrayChip>
      ))}
    </div>
  );
}

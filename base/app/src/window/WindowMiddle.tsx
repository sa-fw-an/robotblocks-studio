import type { Registry } from '@rbs/kernel';
import type { PluginGroup } from '@rbs/plugin-api';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { PaletteGroup } from '../palette-list';
import { ToolsList } from '../tools/ToolsList';
import { DockedTools, FloatingTools } from '../tools/ToolWindows';
import type { ToolStore } from '../tools/tool-store';
import type { ToolParts } from '../tools/ToolWindows';
import type { AppWindowProps } from './app-window-props';
import { listPieces } from './piece-order';
import type { PieceParts } from './PieceView';
import { BlocksLinkContext } from './rail/blocks-link';
import type { PaletteJump } from './rail/blocks-link';
import { AddButton } from './rail/AddButton';
import { FamilyRail } from './rail/FamilyRail';
import { SidePanel } from './rail/SidePanel';
import { useSidePanel } from './rail/use-side-panel';
import { StageCard } from './StageCard';
import type { UserSettings } from './user-settings';

type SidePanelsProps = {
  registry: Pick<Registry, 'pieces' | 'tools' | 'toolGroups'>;
  parts: PieceParts;
  phoneStatusBar: ReactNode;
  openTool: (tool: string) => void;
  openPluginGroup: (group: PluginGroup) => void;
};

// Only a phone fills the side panels: its Tools tab, with the status items, the tools list, then Add, as it has no rail.
function SidePanels(props: SidePanelsProps): ReactNode {
  const { parts, openPluginGroup } = props;
  if (props.phoneStatusBar === undefined) return null;
  return (
    <aside
      id="rbs-side-panels"
      className="rbs-side-panels"
      data-rbs-target="side.panels"
      aria-label={parts.findText('window.spaces.tools')}
      data-space
      tabIndex={-1}
    >
      {props.phoneStatusBar}
      <div className="rbs-side-panel-list">
        <ToolsList
          registry={props.registry}
          findText={parts.findText}
          open={props.openTool}
          turnOnTools={() => {
            openPluginGroup('tools');
          }}
        />
      </div>
      <AddButton
        registry={props.registry}
        parts={parts}
        place="phone"
        isCurrent={false}
        showMoreBlocks={() => {
          openPluginGroup('blocks');
        }}
        showMoreTools={() => {
          openPluginGroup('tools');
        }}
      />
    </aside>
  );
}

type WorkspaceSpaceProps = {
  registry: Pick<Registry, 'pieces'>;
  parts: PieceParts;
  workspace: ReactNode;
  userSettings: UserSettings;
  toolParts: ToolParts;
};

// The stage card comes after the blocks, so F6 goes rail, side panel, workspace, stage.
function WorkspaceSpace(props: WorkspaceSpaceProps): ReactNode {
  const { parts } = props;
  return (
    <main
      id="rbs-workspace"
      className="rbs-workspace"
      data-rbs-target="workspace"
      aria-label={parts.findText('window.spaces.workspace')}
      data-space
      tabIndex={-1}
    >
      {props.workspace}
      <StageCard
        pieces={listPieces(props.registry, 'stage')}
        buttonPieces={listPieces(props.registry, 'stage.buttons')}
        parts={parts}
        userSettings={props.userSettings}
      />
      <FloatingTools parts={props.toolParts} />
    </main>
  );
}

type WindowMiddleProps = {
  registry: Pick<Registry, 'pieces' | 'tools' | 'toolGroups' | 'palettes'>;
  parts: PieceParts;
  palettes: ReactNode;
  workspace: ReactNode;
  userSettings: UserSettings;
  pluginSwitches: AppWindowProps['pluginSwitches'];
  hiddenPlugins: AppWindowProps['hiddenPlugins'];
  // On a phone the status items show in the Tools tab; elsewhere this is undefined.
  phoneStatusBar: ReactNode;
  toolParts: ToolParts;
  // A tap in the palettes added blocks: a phone closes its drawer, so they show.
  tellBlocksAdded: () => void;
  openPhonePalettes: () => void;
  // Opens Settings › Blocks and tools at one group, from a tools list with no tool on or a phone's Add menu.
  openPluginGroup: (group: PluginGroup) => void;
};

type SidePanelState = ReturnType<typeof useSidePanel>;
type PhoneDrawer = Pick<WindowMiddleProps, 'tellBlocksAdded' | 'openPhonePalettes'>;

// The palettes the palette bar shows, the rail's request to show one, and the link that carries them to the
// palette bar and the workspace.
function useRailPalettes(panel: SidePanelState, drawer: PhoneDrawer) {
  const [groups, setGroups] = useState<PaletteGroup[]>([]);
  const [jump, setJump] = useState<PaletteJump | undefined>(undefined);
  function openPalettes(): void {
    if (panel.isPhone) drawer.openPhonePalettes();
    else panel.show('blocks');
  }
  function choosePalette(palette: string): void {
    panel.show('blocks');
    setJump({ palette });
  }
  return {
    groups,
    choosePalette,
    link: { jump, showPalettes: setGroups, tellBlocksAdded: drawer.tellBlocksAdded, openPalettes },
  };
}

// A plugin's `api.tools.showPalette` opens the side panel at that palette, as choosing it in the rail does.
function useShownPalettes(store: ToolStore, choosePalette: (palette: string) => void): void {
  useEffect(() => store.listenForShownPalettes(choosePalette), [store, choosePalette]);
}

type WindowAddButtonProps = Pick<WindowMiddleProps, 'registry' | 'parts'> & {
  panel: SidePanelState;
};

// Add sits at the foot of the side panel, or of the rail while the panel is hidden. Its More blocks and More tools
// show in the side panel.
function WindowAddButton({ registry, parts, panel }: WindowAddButtonProps): ReactNode {
  const isShowingMore = panel.view === 'moreBlocks' || panel.view === 'moreTools';
  return (
    <AddButton
      registry={registry}
      parts={parts}
      place={panel.isOpen ? 'panel' : 'rail'}
      isCurrent={panel.isOpen && isShowingMore}
      showMoreBlocks={() => {
        panel.show('moreBlocks');
      }}
      showMoreTools={() => {
        panel.show('moreTools');
      }}
    />
  );
}

type WindowRailProps = WindowMiddleProps & {
  panel: SidePanelState;
  rail: ReturnType<typeof useRailPalettes>;
};

function WindowRail({ registry, parts, panel, rail }: WindowRailProps): ReactNode {
  return (
    <FamilyRail
      groups={rail.groups}
      isHidden={panel.isOpen}
      findText={parts.findText}
      choosePalette={rail.choosePalette}
      showTools={() => {
        panel.show('tools');
      }}
      showPanel={() => {
        panel.show(panel.view);
      }}
      addButton={
        !panel.isOpen && <WindowAddButton registry={registry} parts={parts} panel={panel} />
      }
    />
  );
}

/** The rail or the side panel, the workspace with the stage card over it, and the phone's panels. */
export function WindowMiddle(props: WindowMiddleProps): ReactNode {
  const { parts, userSettings } = props;
  const { findText } = parts;
  const panel = useSidePanel(userSettings);
  const rail = useRailPalettes(panel, props);
  useShownPalettes(props.toolParts.store, rail.choosePalette);
  const openTool = (tool: string) => {
    props.toolParts.store.open(tool);
  };
  return (
    <div className="rbs-middle">
      <BlocksLinkContext value={rail.link}>
        {!panel.isPhone && <WindowRail {...props} panel={panel} rail={rail} />}
        <SidePanel
          {...props}
          panel={panel}
          findText={findText}
          openTool={openTool}
          turnOnTools={() => {
            props.openPluginGroup('tools');
          }}
          addButton={panel.isOpen && !panel.isPhone && <WindowAddButton {...props} panel={panel} />}
        />
        <WorkspaceSpace {...props} />
      </BlocksLinkContext>
      <SidePanels {...props} openTool={openTool} />
      <DockedTools parts={props.toolParts} />
    </div>
  );
}

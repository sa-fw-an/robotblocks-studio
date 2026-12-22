import { useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { Registry } from '@rbs/kernel';
import { Icon } from '@rbs/plugin-api';
import type { FindText } from '../../find-text';
import { ToolsList } from '../../tools/ToolsList';
import type { AppWindowProps } from '../app-window-props';
import { paletteWidth, WIDTH_SETTINGS } from '../palette-width';
import type { BarLayout } from '../palette-width';
import { PaletteResizer } from '../PaletteResizer';
import type { UserSettings } from '../user-settings';
import { PluginSwitchList } from './PluginSwitchList';
import type { useSidePanel } from './use-side-panel';
import './side-panel.css';

type SidePanelProps = {
  palettes: ReactNode;
  panel: ReturnType<typeof useSidePanel>;
  userSettings: UserSettings;
  findText: FindText;
  registry: Pick<Registry, 'tools' | 'toolGroups' | 'palettes'>;
  openTool: (tool: string) => void;
  turnOnTools: () => void;
  pluginSwitches: AppWindowProps['pluginSwitches'];
  hiddenPlugins: AppWindowProps['hiddenPlugins'];
  // The Add button, with the menu it opens, for the panel's foot. The rail has it while the panel is hidden.
  addButton: ReactNode;
};

// The width shown: the drag's while one runs, else the width stored for this layout.
function usePanelWidth(userSettings: UserSettings, layout: BarLayout) {
  const values = useSyncExternalStore(userSettings.subscribe, userSettings.read);
  const [dragWidth, setDragWidth] = useState<number | undefined>(undefined);
  const storedWidth = paletteWidth(values[WIDTH_SETTINGS[layout]], layout);
  function store(width: number | null): void {
    setDragWidth(undefined);
    void userSettings.change(WIDTH_SETTINGS[layout], width);
  }
  return {
    width: dragWidth ?? storedWidth,
    isDragging: dragWidth !== undefined,
    setDragWidth,
    store,
  };
}

// The other views are drawn only while chosen. The blocks stay drawn, so their search and scroll are kept.
function PanelBody(props: SidePanelProps): ReactNode {
  const { panel, findText } = props;
  return (
    <>
      <div className="rbs-palette-scroll" hidden={panel.view !== 'blocks'}>
        {props.palettes}
      </div>
      {panel.view === 'tools' && (
        <div className="rbs-side-panel-list">
          <ToolsList
            registry={props.registry}
            findText={findText}
            open={props.openTool}
            turnOnTools={props.turnOnTools}
          />
        </div>
      )}
      {(panel.view === 'moreBlocks' || panel.view === 'moreTools') && (
        <div className="rbs-side-panel-list">
          <h2 className="rbs-side-panel-title">{findText(`window.rail.${panel.view}`)}</h2>
          <PluginSwitchList
            shows={panel.view === 'moreBlocks' ? 'blocks' : 'tools'}
            switches={props.pluginSwitches}
            hiddenPlugins={props.hiddenPlugins}
            registry={props.registry}
            findText={findText}
          />
        </div>
      )}
    </>
  );
}

const TABS = [
  { view: 'blocks', icon: 'palettes' },
  { view: 'tools', icon: 'toolGrid' },
] as const;

// Blocks and Tools, then the button that hides the panel. Neither is pressed while Add's plugins show.
function PanelHeader({ panel, findText }: Pick<SidePanelProps, 'panel' | 'findText'>): ReactNode {
  const hideWords = findText('window.rail.hidePanel');
  return (
    <div className="rbs-side-panel-header">
      <div className="rbs-side-panel-tabs" role="group" aria-label={findText('window.rail.label')}>
        {TABS.map(({ view, icon }) => (
          <button
            key={view}
            type="button"
            aria-pressed={panel.view === view}
            onClick={() => {
              panel.show(view);
            }}
          >
            <Icon name={icon} />
            <span>{findText(`window.rail.${view}`)}</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        className="rbs-icon-button"
        aria-label={hideWords}
        data-tip={hideWords}
        data-panel-button="hidePanel"
        onClick={panel.hide}
      >
        <Icon name="hide" />
      </button>
    </div>
  );
}

/** The `palette.bar` space at the window's start edge: the blocks, the tools list or the plugins to add, under their tabs,
    with Add at the foot. It slides fully away and back, and its end edge resizes it. On a phone it is the bottom bar's blocks drawer. */
export function SidePanel(props: SidePanelProps): ReactNode {
  const { panel, findText } = props;
  const sizing = usePanelWidth(props.userSettings, panel.barLayout);
  const isClosed = !panel.isOpen;
  return (
    <>
      <section
        id="rbs-palette-bar"
        className="rbs-palette-bar"
        data-rbs-target="palette.bar"
        aria-label={findText('window.rail.panel')}
        // A hidden panel is not a space F6 can go to.
        data-space={isClosed ? undefined : ''}
        data-closed={isClosed ? 'true' : undefined}
        data-resizing={sizing.isDragging ? 'true' : undefined}
        style={panel.isPhone ? undefined : { width: isClosed ? 0 : sizing.width }}
        tabIndex={-1}
      >
        <div className="rbs-palette-slide" style={isClosed ? { width: sizing.width } : undefined}>
          {!panel.isPhone && <PanelHeader panel={panel} findText={findText} />}
          <PanelBody {...props} />
          {props.addButton}
        </div>
      </section>
      {!panel.isPhone && !isClosed && (
        <PaletteResizer
          width={sizing.width}
          layout={panel.barLayout}
          label={findText('window.paletteWidth')}
          onResize={sizing.setDragWidth}
          onResizeEnd={sizing.store}
          // No stored width: the panel goes back to its starting width.
          onReset={() => {
            sizing.store(null);
          }}
        />
      )}
    </>
  );
}

import { useState, useSyncExternalStore } from 'react';
import type { ReactNode, UIEvent } from 'react';
import type { Registry } from '@rbs/kernel';
import type { IconName } from '@rbs/plugin-api';
import type { FindText } from '../../find-text';
import { ToolsList } from '../../tools/ToolsList';
import type { AppWindowProps } from '../app-window-props';
import { CardHeader } from '../CardHeader';
import type { CardButton } from '../CardHeader';
import { paletteWidth, WIDTH_SETTINGS } from '../palette-width';
import type { BarLayout } from '../palette-width';
import { PaletteResizer } from '../PaletteResizer';
import type { UserSettings } from '../user-settings';
import { PluginSwitchList } from './PluginSwitchList';
import type { SidePanelView } from './side-panel-view';
import type { useSidePanel } from './use-side-panel';
import './rail.css';

// A palette's row counts as at the top once it is under the sticky search row and plugin heading.
const TOP_ROW_OFFSET_PX = 96;

const HEADER: Record<SidePanelView, { icon: IconName; title: string }> = {
  blocks: { icon: 'palettes', title: 'window.rail.blocks' },
  tools: { icon: 'toolGrid', title: 'window.rail.tools' },
  moreBlocks: { icon: 'blocks', title: 'window.rail.moreBlocks' },
  moreTools: { icon: 'toolGrid', title: 'window.rail.moreTools' },
};

type SidePanelProps = {
  palettes: ReactNode;
  panel: ReturnType<typeof useSidePanel>;
  userSettings: UserSettings;
  findText: FindText;
  registry: Pick<Registry, 'tools' | 'toolGroups' | 'palettes'>;
  openTool: (tool: string) => void;
  turnOnTools: () => void;
  pluginSwitches: AppWindowProps['pluginSwitches'];
  // Told which palette is at the top of the blocks as they scroll, so the rail can mark it.
  tellTopPalette: (palette: string | undefined) => void;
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

/** The last palette row whose top has scrolled up to the top of the blocks, or the first palette. */
function paletteAtTop(scroller: HTMLElement): string | undefined {
  const top = scroller.getBoundingClientRect().top + TOP_ROW_OFFSET_PX;
  const rows = [...scroller.querySelectorAll<HTMLElement>('[data-palette]')];
  const atTop = rows.findLast((row) => row.getBoundingClientRect().top <= top) ?? rows[0];
  return atTop?.dataset.palette;
}

// The other views are drawn only while chosen. The blocks stay drawn, so their search and scroll are kept.
function PanelBody(props: SidePanelProps): ReactNode {
  const { panel, findText } = props;
  return (
    <>
      <div
        className="rbs-palette-scroll"
        hidden={panel.view !== 'blocks'}
        onScroll={(event: UIEvent<HTMLElement>) => {
          props.tellTopPalette(paletteAtTop(event.currentTarget));
        }}
      >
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
          <PluginSwitchList
            shows={panel.view === 'moreBlocks' ? 'blocks' : 'tools'}
            switches={props.pluginSwitches}
            registry={props.registry}
            findText={findText}
          />
        </div>
      )}
    </>
  );
}

function PanelHeader({ panel, findText }: Pick<SidePanelProps, 'panel' | 'findText'>): ReactNode {
  const header = HEADER[panel.view];
  const hideButton: CardButton = {
    name: 'hidePanel',
    icon: 'hide',
    label: findText('window.rail.hidePanel'),
    press: panel.hide,
  };
  return (
    <CardHeader
      icon={header.icon}
      title={findText(header.title)}
      handle={undefined}
      buttons={[hideButton]}
    />
  );
}

/** The `palette.bar` space beside the rail: the blocks, the tools list or the plugins to add, under a header row.
    It slides fully away and back, and its end edge resizes it. On a phone it is the bottom bar's blocks drawer. */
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

import { useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import { Icon } from '@rbs/plugin-api';
import { useLayoutSize } from './layout-size';
import { CLOSED_SETTING, togglePaletteBar } from './palette-bar-shown';
import { paletteWidth, WIDTH_SETTINGS } from './palette-width';
import type { BarLayout } from './palette-width';
import { PaletteResizer } from './PaletteResizer';
import type { UserSettings } from './user-settings';

type PaletteSpaceProps = { palettes: ReactNode; userSettings: UserSettings; findText: FindText };

// The width shown: the drag's while one runs, else the width stored for this layout.
function usePaletteWidth(userSettings: UserSettings, layout: BarLayout) {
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

type FoldButtonProps = { isClosed: boolean; userSettings: UserSettings; findText: FindText };

function FoldButton({ isClosed, userSettings, findText }: FoldButtonProps): ReactNode {
  return (
    <button
      type="button"
      className="rbs-icon-button rbs-palette-fold"
      aria-label={findText('window.palettesButton')}
      aria-expanded={!isClosed}
      data-tip={findText(isClosed ? 'window.showPalettes' : 'window.hidePalettes')}
      onClick={() => {
        togglePaletteBar(userSettings);
      }}
    >
      <Icon name={isClosed ? 'showPalettes' : 'hidePalettes'} />
    </button>
  );
}

type BarProps = {
  isPhone: boolean;
  isClosed: boolean;
  isDragging: boolean;
  width: number;
  label: string;
  children: ReactNode;
};

// The bar itself. On a phone the drawer's CSS sizes it; elsewhere it is as wide as set, or 0 when hidden.
function Bar({ isPhone, isClosed, isDragging, width, label, children }: BarProps): ReactNode {
  const barWidth = isClosed ? 0 : width;
  return (
    <section
      id="rbs-palette-bar"
      className="rbs-palette-bar"
      data-rbs-target="palette.bar"
      aria-label={label}
      // A hidden bar is not a space F6 can go to (09 §13.1).
      data-space={isClosed ? undefined : ''}
      data-closed={isClosed ? 'true' : undefined}
      data-resizing={isDragging ? 'true' : undefined}
      style={isPhone ? undefined : { width: barWidth }}
      tabIndex={-1}
    >
      {children}
    </section>
  );
}

/** The `palette.bar` space. A button slides it fully away and back, and its end edge resizes it; on a phone it is the bottom bar's drawer instead (08 §13.2). */
export function PaletteSpace({ palettes, userSettings, findText }: PaletteSpaceProps): ReactNode {
  const values = useSyncExternalStore(userSettings.subscribe, userSettings.read);
  const layout = useLayoutSize();
  const isPhone = layout === 'phone';
  const isClosed = !isPhone && values[CLOSED_SETTING] === true;
  const barLayout = layout === 'tablet' ? 'tablet' : 'desktop';
  const sizing = usePaletteWidth(userSettings, barLayout);
  const label = findText('window.spaces.palettes');
  return (
    <>
      <Bar {...sizing} isPhone={isPhone} isClosed={isClosed} label={label}>
        {!isPhone && (
          <FoldButton isClosed={isClosed} userSettings={userSettings} findText={findText} />
        )}
        <div className="rbs-palette-slide" style={isClosed ? { width: sizing.width } : undefined}>
          {palettes}
        </div>
      </Bar>
      {!isPhone && !isClosed && (
        <PaletteResizer
          width={sizing.width}
          layout={barLayout}
          label={findText('window.paletteWidth')}
          onResize={sizing.setDragWidth}
          onResizeEnd={sizing.store}
          // No stored width: the bar goes back to its starting width.
          onReset={() => {
            sizing.store(null);
          }}
        />
      )}
    </>
  );
}

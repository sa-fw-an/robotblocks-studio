import { useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import { Icon } from './icons';
import { useLayoutSize } from './layout-size';
import { paletteWidth, WIDTH_SETTING } from './palette-width';
import { PaletteResizer } from './PaletteResizer';
import type { UserSettings } from './user-settings';

// Whether the palette bar is folded away is kept per user, not in the project (09 §12).
const CLOSED_SETTING = 'app.paletteBarClosed';

type PaletteSpaceProps = { palettes: ReactNode; userSettings: UserSettings; findText: FindText };

// The width shown: the drag's while one runs, else the stored width.
function usePaletteWidth(userSettings: UserSettings, isTablet: boolean) {
  const values = useSyncExternalStore(userSettings.subscribe, userSettings.read);
  const [dragWidth, setDragWidth] = useState<number | undefined>(undefined);
  const storedWidth = paletteWidth(values[WIDTH_SETTING], isTablet ? 'tablet' : 'desktop');
  function store(width: number | null): void {
    setDragWidth(undefined);
    void userSettings.change(WIDTH_SETTING, width);
  }
  return { width: dragWidth ?? storedWidth, setDragWidth, store };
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
      onClick={() => void userSettings.change(CLOSED_SETTING, !isClosed)}
    >
      <Icon name={isClosed ? 'showPalettes' : 'hidePalettes'} />
    </button>
  );
}

/** The `palette.bar` space. A button folds it to a thin strip and back, and its end edge resizes it; on a phone it is the bottom bar's drawer instead (08 §13.2). */
export function PaletteSpace({ palettes, userSettings, findText }: PaletteSpaceProps): ReactNode {
  const values = useSyncExternalStore(userSettings.subscribe, userSettings.read);
  const layout = useLayoutSize();
  const isPhone = layout === 'phone';
  const isClosed = !isPhone && values[CLOSED_SETTING] === true;
  const { width, setDragWidth, store } = usePaletteWidth(userSettings, layout === 'tablet');
  const canResize = !isPhone && !isClosed;
  return (
    <>
      <section
        id="rbs-palette-bar"
        className="rbs-palette-bar"
        data-rbs-target="palette.bar"
        aria-label={findText('window.spaces.palettes')}
        data-space
        data-closed={isClosed ? 'true' : undefined}
        style={canResize ? { width } : undefined}
        tabIndex={-1}
      >
        {!isPhone && (
          <FoldButton isClosed={isClosed} userSettings={userSettings} findText={findText} />
        )}
        {palettes}
      </section>
      {canResize && (
        <PaletteResizer
          width={width}
          label={findText('window.paletteWidth')}
          onResize={setDragWidth}
          onResizeEnd={store}
          // No stored width: the bar goes back to its starting width.
          onReset={() => {
            store(null);
          }}
        />
      )}
    </>
  );
}

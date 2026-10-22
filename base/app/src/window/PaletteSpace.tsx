import { useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import { Icon } from './icons';
import { useLayoutSize } from './layout-size';
import type { UserSettings } from './user-settings';

// Whether the palette bar is folded away is kept per user, not in the project (09 §12).
const CLOSED_SETTING = 'app.paletteBarClosed';

type PaletteSpaceProps = { palettes: ReactNode; userSettings: UserSettings; findText: FindText };

/** The `palette.bar` space. A button folds it to a thin strip and back; on a phone it is the bottom bar's drawer instead (08 §13.2). */
export function PaletteSpace({ palettes, userSettings, findText }: PaletteSpaceProps): ReactNode {
  const values = useSyncExternalStore(userSettings.subscribe, userSettings.read);
  const isPhone = useLayoutSize() === 'phone';
  const isClosed = !isPhone && values[CLOSED_SETTING] === true;
  return (
    <section
      id="rbs-palette-bar"
      className="rbs-palette-bar"
      aria-label={findText('window.spaces.palettes')}
      data-space
      data-closed={isClosed ? 'true' : undefined}
      tabIndex={-1}
    >
      {!isPhone && (
        <button
          type="button"
          className="rbs-icon-button rbs-palette-fold"
          aria-label={findText('window.palettesButton')}
          aria-expanded={!isClosed}
          onClick={() => void userSettings.change(CLOSED_SETTING, !isClosed)}
        >
          <Icon name="palettes" />
        </button>
      )}
      {palettes}
    </section>
  );
}

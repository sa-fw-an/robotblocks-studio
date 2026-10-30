import { useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import type { FindText } from '../find-text';
import { CardHeader } from './CardHeader';
import type { CardButton } from './CardHeader';
import { paletteWidth, WIDTH_SETTINGS } from './palette-width';
import type { BarLayout } from './palette-width';
import { PaletteResizer } from './PaletteResizer';
import type { UserSettings } from './user-settings';
import './palette-space.css';

type PaletteSpaceProps = {
  palettes: ReactNode;
  userSettings: UserSettings;
  findText: FindText;
  isPhone: boolean;
  isClosed: boolean;
  barLayout: BarLayout;
  // The buttons at the end of the bar's header row.
  buttons: CardButton[];
};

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

/** The `palette.bar` space beside the workspace: a header row, then the palettes. It slides fully away and back,
    and its end edge resizes it; on a phone it is the bottom bar's drawer instead (08 §5, §13.2). */
export function PaletteSpace(props: PaletteSpaceProps): ReactNode {
  const { userSettings, findText, isPhone, isClosed, barLayout } = props;
  const sizing = usePaletteWidth(userSettings, barLayout);
  const label = findText('window.spaces.palettes');
  return (
    <>
      <Bar {...sizing} isPhone={isPhone} isClosed={isClosed} label={label}>
        <div className="rbs-palette-slide" style={isClosed ? { width: sizing.width } : undefined}>
          {!isPhone && (
            <CardHeader icon="palettes" title={label} handle={undefined} buttons={props.buttons} />
          )}
          <div className="rbs-palette-scroll">{props.palettes}</div>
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

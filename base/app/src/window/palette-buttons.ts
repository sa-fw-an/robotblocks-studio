import type { FindText } from '../find-text';
import type { CardButton } from './CardHeader';
import { togglePaletteBar } from './palette-bar-shown';
import type { UserSettings } from './user-settings';

type ButtonParts = {
  userSettings: UserSettings;
  findText: FindText;
  setFloating: (isFloating: boolean) => void;
};

/** The palette bar's header buttons. Their names match the focus moves in use-palette-modes.ts. */
export function paletteButtons({ userSettings, findText, setFloating }: ButtonParts) {
  function toggleHidden(): void {
    togglePaletteBar(userSettings);
  }
  const hide: CardButton = {
    name: 'hidePalettes',
    icon: 'hide',
    label: findText('window.hidePalettes'),
    press: toggleHidden,
  };
  const show: CardButton = {
    name: 'showPalettes',
    icon: 'rollDown',
    label: findText('window.showPalettes'),
    press: toggleHidden,
  };
  const popOut: CardButton = {
    name: 'popOut',
    icon: 'popOut',
    label: findText('window.popOutPalettes'),
    press: () => {
      setFloating(true);
    },
  };
  const dock: CardButton = {
    name: 'dockPalettes',
    icon: 'dockIn',
    label: findText('window.dockPalettes'),
    press: () => {
      setFloating(false);
    },
  };
  return { hide, show, popOut, dock };
}

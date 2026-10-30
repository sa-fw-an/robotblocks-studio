import type { FindText } from '../find-text';
import type { CardButton } from './CardHeader';
import { togglePaletteBar } from './palette-bar-shown';
import type { UserSettings } from './user-settings';

/** The palette bar's header buttons. Their names match the focus moves in use-palette-modes.ts. */
export function paletteButtons(userSettings: UserSettings, findText: FindText) {
  const hide: CardButton = {
    name: 'hidePalettes',
    icon: 'hide',
    label: findText('window.hidePalettes'),
    press: () => {
      togglePaletteBar(userSettings);
    },
  };
  const show: CardButton = {
    name: 'showPalettes',
    icon: 'rollDown',
    label: findText('window.showPalettes'),
    press: () => {
      togglePaletteBar(userSettings);
    },
  };
  return { hide, show };
}

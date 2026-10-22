import type { KeyboardEvent, ReactNode } from 'react';
import type { FindText } from '../find-text';
import { Icon } from './icons';
import type { IconName } from './icons';
import { tabAfterArrow } from './tab-arrows';

/** The one main area a phone shows at a time (09 §4). */
export type PhoneView = 'blocks' | 'stage' | 'panels';

const VIEW_ICONS: Record<PhoneView, IconName> = {
  blocks: 'blocks',
  stage: 'stage',
  panels: 'panels',
};

// The window area each tab shows.
const VIEW_AREAS: Record<PhoneView, string> = {
  blocks: 'rbs-workspace',
  stage: 'rbs-stage',
  panels: 'rbs-side-panels',
};

type PhoneBarProps = {
  views: PhoneView[];
  chosen: PhoneView;
  choose: (view: PhoneView) => void;
  isPaletteOpen: boolean;
  togglePalettes: () => void;
  findText: FindText;
};

type ViewTabsProps = Omit<PhoneBarProps, 'isPaletteOpen' | 'togglePalettes'>;

// The views are tabs: arrow keys move between them, Tab moves on (WAI-ARIA tabs pattern).
function ViewTabs({ views, chosen, choose, findText }: ViewTabsProps): ReactNode {
  function moveWithArrows(event: KeyboardEvent): void {
    const next = tabAfterArrow(event, views, chosen);
    if (next === undefined) return;
    choose(next);
    document.getElementById(`rbs-phone-tab-${next}`)?.focus();
  }
  return (
    <div role="tablist" aria-label={findText('window.phone.views')} onKeyDown={moveWithArrows}>
      {views.map((view) => (
        <button
          key={view}
          id={`rbs-phone-tab-${view}`}
          type="button"
          role="tab"
          aria-selected={view === chosen}
          aria-controls={VIEW_AREAS[view]}
          tabIndex={view === chosen ? 0 : -1}
          onClick={() => {
            choose(view);
          }}
        >
          <Icon name={VIEW_ICONS[view]} />
          {findText(`window.phone.${view}`)}
        </button>
      ))}
    </div>
  );
}

/** The phone's one bottom bar: the palette drawer's button, then the Blocks, Stage and Panels tabs (09 §4, 08 §13.2). */
export function PhoneBar(props: PhoneBarProps): ReactNode {
  const { isPaletteOpen, togglePalettes, findText } = props;
  return (
    <nav className="rbs-phone-bar" aria-label={findText('window.phone.bar')}>
      <button
        type="button"
        aria-expanded={isPaletteOpen}
        aria-controls="rbs-palette-bar"
        onClick={togglePalettes}
      >
        <Icon name="palettes" />
        {findText('window.phone.palettes')}
      </button>
      <ViewTabs {...props} />
    </nav>
  );
}

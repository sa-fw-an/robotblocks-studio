import type { CSSProperties, ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { StartStack } from './block-pictures';
import { blockColors, word } from './window-parts';
import type { Find } from './window-parts';

// Pictures of what shows before the window: "Who's making today?" and Home.

// A block's outline at icon size, as the picker and the rail draw each family.
const BLOCK_SHAPE =
  'M2.5 4.5a2 2 0 0 1 2-2h4l2 2.5h5l2-2.5h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-14l-2 2.5h-5l-2-2.5h-4a2 2 0 0 1-2-2Z';

/** A palette's small block in its own colour, as the rail and the picker draw it. */
export function FamilyShape(props: { className: string; colorName: string }): ReactNode {
  const colors = blockColors(props.colorName);
  return (
    <svg
      className={props.className}
      viewBox="0 0 36 24"
      aria-hidden="true"
      style={{ fill: colors.fill, stroke: colors.stroke }}
    >
      <path d={BLOCK_SHAPE} />
    </svg>
  );
}

type FamilyStyle = CSSProperties & Record<'--rbs-family-fill' | '--rbs-family-stroke', string>;

// The shipped presets with their family colours, as the picker shows them; the picture is the preset's icon.
const PRESETS: { name: string; icon: IconName; colorName: string }[] = [
  { name: 'starter', icon: 'blocks', colorName: 'logic.flow' },
  { name: 'music', icon: 'quaver', colorName: 'music.pitch' },
  { name: 'art', icon: 'pen', colorName: 'turtle.pen' },
  { name: 'studio', icon: 'tool', colorName: 'logic.boolean' },
];

/** "Who's making today?" with a card for each preset; Studio, the one picked at first, is picked. */
export function PickerCards({ find }: { find: Find }): ReactNode {
  return (
    <div className="tour-picker">
      <p className="tour-picture-title">{word(find, 'pickerTitle')}</p>
      <div className="rbs-picker-cards">
        {PRESETS.map((preset) => {
          const colors = blockColors(preset.colorName);
          const style: FamilyStyle = {
            '--rbs-family-fill': colors.fill,
            '--rbs-family-stroke': colors.stroke,
          };
          return (
            <button
              key={preset.name}
              type="button"
              role="radio"
              aria-checked={preset.name === 'studio'}
              className="rbs-picker-card"
              style={style}
            >
              <span className="rbs-picker-picture">
                <Icon name={preset.icon} />
              </span>
              <span className="rbs-picker-name">
                <FamilyShape className="rbs-picker-shape" colorName={preset.colorName} />
                {word(find, preset.name)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** One of Home's big buttons: an icon in a tile, its title, and a line about it if it has one. */
function HomeTile(props: {
  find: Find;
  icon: IconName;
  words: string;
  about?: string;
  isMain?: boolean;
}): ReactNode {
  const { find } = props;
  return (
    <button type="button" className="rbs-home-tile" data-main={props.isMain}>
      <span className="rbs-home-tile-icon">
        <Icon name={props.icon} />
      </span>
      <span className="rbs-home-tile-words">
        <span className="rbs-home-tile-title">{word(find, props.words)}</span>
        {props.about !== undefined && (
          <span className="rbs-home-meta">{word(find, props.about)}</span>
        )}
      </span>
    </button>
  );
}

function ContinueCard({ find }: { find: Find }): ReactNode {
  return (
    <button type="button" className="rbs-home-continue">
      <span className="rbs-home-continue-picture">
        <StartStack find={find} />
      </span>
      <span className="rbs-home-continue-words">
        <span className="rbs-home-label">{word(find, 'lastProject')}</span>
        <span className="rbs-home-continue-title">{word(find, 'untitled')}</span>
        <span className="rbs-home-meta">{word(find, 'savedJustNow')}</span>
        <span className="rbs-home-continue-button">{word(find, 'continue')}</span>
      </span>
    </button>
  );
}

/** Home: "Welcome back", the last project with Continue, then New project, Examples, Planet and Lessons. */
export function HomePicture({ find }: { find: Find }): ReactNode {
  return (
    <div className="rbs-home-page tour-home">
      <p className="tour-picture-title">{word(find, 'welcomeBack')}</p>
      <ContinueCard find={find} />
      <div className="rbs-home-tiles">
        <HomeTile find={find} icon="newFile" words="newProject" about="newProjectAbout" isMain />
        <HomeTile find={find} icon="examples" words="examples" about="examplesAbout" />
        <HomeTile find={find} icon="globe" words="planet" />
        <HomeTile find={find} icon="compass" words="lessons" />
      </div>
    </div>
  );
}

/** Home's Planet and Lessons buttons. */
export function PlanetAndLessons({ find }: { find: Find }): ReactNode {
  return (
    <div className="rbs-home-page tour-planet-lessons">
      <div className="rbs-home-tiles">
        <HomeTile find={find} icon="globe" words="planet" />
        <HomeTile find={find} icon="compass" words="lessons" />
      </div>
    </div>
  );
}

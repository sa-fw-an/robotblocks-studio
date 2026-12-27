import { Icon, IconButton, nameKey } from '@rbs/plugin-api';
import type { ToolAction } from '@rbs/plugin-api';
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Span } from '../layout';
import {
  copyChosen,
  makePartOf,
  playBox,
  onlyPartOf,
  removeChosen,
  repeatChosen,
  showBlocksOf,
} from './box-actions';
import { factsOfBox, nameOfBox, wordsOf } from './box-words';
import { RenamePart } from './rename-part';
import type { Timeline } from './use-timeline';

type ChosenBoxProps = { timeline: Timeline; span: Span; focusChosen: () => void };

function TimesStepper({ timeline, span: { box } }: ChosenBoxProps): ReactNode {
  const { api } = timeline;
  const count = String(box.times);
  const changeBy = (step: number) => () => {
    repeatChosen(timeline, box.id, box.times + step);
  };
  return (
    <div role="group" aria-label={api.text.find('repeat.label')} className="song-timeline-times">
      <IconButton
        icon="minus"
        label={api.text.find('repeat.less')}
        isDisabled={box.times <= 1}
        onClick={changeBy(-1)}
      />
      <span>{wordsOf(api, box.times === 1 ? 'once' : 'times', { count })}</span>
      <IconButton icon="plus" label={api.text.find('repeat.more')} onClick={changeBy(1)} />
    </div>
  );
}

// What can be done with the chosen box, in the order the buttons stand.
function actionsOf(
  { timeline, span: { box }, focusChosen }: ChosenBoxProps,
  askName: () => void,
): ToolAction[] {
  const words = (name: string) => ({ name, label: timeline.api.text.find(`actions.${name}`) });
  const playFrom: ToolAction = {
    ...words('playFrom'),
    icon: 'play',
    act: () => void playBox(timeline, box),
  };
  const loop: ToolAction = {
    ...words('loop'),
    icon: 'loop',
    act: () => void playBox(timeline, box, { isLooping: true }),
  };
  const makePart: ToolAction = {
    ...words('makePart'),
    icon: 'plus',
    act: () => {
      makePartOf(timeline, box.id);
    },
  };
  const rename: ToolAction = { ...words('rename'), icon: 'pen', act: askName };
  const copy: ToolAction = {
    ...words('copy'),
    icon: 'copy',
    isDisabled: box.isLast,
    act: () => {
      copyChosen(timeline, box.id);
    },
  };
  const show: ToolAction = {
    ...words('show'),
    icon: 'blocks',
    act: () => {
      showBlocksOf(timeline, box);
    },
  };
  const remove: ToolAction = {
    ...words('remove'),
    icon: 'trash',
    act: () => {
      focusChosen();
      removeChosen(timeline, box.id);
    },
  };
  const canRename = onlyPartOf(timeline.project, box) !== undefined;
  const own = box.parts.length === 0 ? [makePart] : canRename ? [rename] : [];
  // Other blocks may be many, and only one block can loop.
  const listen = box.parts.length === 0 ? [playFrom] : [playFrom, loop];
  return [...listen, copy, ...own, show, remove];
}

function ChosenTop(props: ChosenBoxProps): ReactNode {
  const { timeline, span } = props;
  const [part] = span.box.parts;
  const { api, colors, times } = timeline;
  const color = part === undefined ? undefined : colors.get(nameKey(part));
  // The number of times stands beside it already.
  const once = { ...span, box: { ...span.box, times: 1 } };
  return (
    <div className="song-timeline-chosen-top">
      <span
        className="song-timeline-swatch"
        style={color === undefined ? undefined : { background: `var(--block-${color}-fill)` }}
        aria-hidden
      />
      <h3 className="song-timeline-chosen-name">{nameOfBox(api, span.box)}</h3>
      <span className="song-timeline-facts">{factsOfBox(api, once, times?.bars ?? [])}</span>
      {span.box.parts.length > 0 && <TimesStepper {...props} />}
    </div>
  );
}

/** The chosen box's name and facts, and everything that can be done with it. */
export function ChosenBox(props: ChosenBoxProps): ReactNode {
  const { timeline, span } = props;
  const [isRenaming, setIsRenaming] = useState(false);
  const part = onlyPartOf(timeline.project, span.box);
  const actions = actionsOf(props, () => {
    setIsRenaming(true);
  });
  return (
    <section
      className="rbs-tool-card song-timeline-chosen"
      aria-label={timeline.api.text.find('chosen')}
    >
      <ChosenTop {...props} />
      <div className="song-timeline-actions">
        {actions.map(({ name, label, icon, isDisabled, act }) => (
          <button
            key={name}
            type="button"
            className="song-timeline-button"
            disabled={isDisabled}
            onClick={act}
          >
            {icon !== undefined && <Icon name={icon} />}
            {label}
          </button>
        ))}
      </div>
      {isRenaming && part !== undefined && (
        <RenamePart
          timeline={timeline}
          name={part}
          close={() => {
            setIsRenaming(false);
          }}
        />
      )}
    </section>
  );
}

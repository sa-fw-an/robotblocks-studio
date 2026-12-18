import './welcome.css';
import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import type { FindText } from '../find-text';
import { StartBrand } from '../start/StartBrand';
import { useLeave } from '../start/use-leave';
import { blockColorVariables } from '../themes/theme';
import type { PresetCard } from './PresetCards';

// The same times as the picker's leave motion in welcome.css.
const LEAVE_TIMES = { full: 200, reduced: 0 };

// A block's outline at icon size: the notch on top and the tab underneath, like every stacking block.
const BLOCK_SHAPE =
  'M2.5 4.5a2 2 0 0 1 2-2h4l2 2.5h5l2-2.5h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-14l-2 2.5h-5l-2-2.5h-4a2 2 0 0 1-2-2Z';

// How far each arrow key moves the pick, before right to left turns Left and Right around.
const ARROW_STEPS: Readonly<Record<string, number>> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

type WelcomeProps = {
  presets: readonly PresetCard[];
  findText: FindText;
  choose: (id: string) => void;
  // The preset Skip gives. Its card is picked first, so what shows picked is what Skip keeps.
  defaultPreset: string;
  skip: () => void;
};

type FamilyStyle = CSSProperties & Record<'--rbs-family-fill' | '--rbs-family-stroke', string>;

// The card's family colour, as the theme's own block colour variables; CSS falls back to the accent.
function familyStyle(color: string | undefined): FamilyStyle | undefined {
  if (color === undefined) return undefined;
  const { fill, stroke } = blockColorVariables(color);
  return { '--rbs-family-fill': `var(${fill})`, '--rbs-family-stroke': `var(${stroke})` };
}

type CardProps = { preset: PresetCard; isPicked: boolean; pick: () => void };

// One preset as a large card: its picture, its family's block shape beside its title, and one line.
function PickerCard({ preset, isPicked, pick }: CardProps): ReactNode {
  const titleId = useId();
  const aboutId = useId();
  return (
    <button
      type="button"
      role="radio"
      className="rbs-picker-card"
      aria-checked={isPicked}
      aria-labelledby={titleId}
      aria-describedby={aboutId}
      tabIndex={isPicked ? 0 : -1}
      style={familyStyle(preset.color)}
      onClick={pick}
    >
      <span className="rbs-picker-picture" aria-hidden="true">
        {preset.picture !== undefined && (
          <svg viewBox="0 0 200 120">
            <use href={preset.picture} />
          </svg>
        )}
      </span>
      <span className="rbs-picker-name">
        <svg className="rbs-picker-shape" viewBox="0 0 36 24" aria-hidden="true">
          <path d={BLOCK_SHAPE} />
        </svg>
        <span id={titleId}>{preset.title}</span>
      </span>
      <span id={aboutId} className="rbs-picker-line">
        {preset.about}
      </span>
    </button>
  );
}

// The picked card: the default preset's at first, then moved by the arrow keys; focus follows it, like radio buttons.
function usePick(presets: readonly PresetCard[], defaultPreset: string, findText: FindText) {
  const count = presets.length;
  const [picked, setPicked] = useState(() =>
    Math.max(
      presets.findIndex((preset) => preset.id === defaultPreset),
      0,
    ),
  );
  const cards = useRef<HTMLDivElement>(null);
  const isRightToLeft = findText('window.direction') === 'rtl';
  function move(event: KeyboardEvent): void {
    const step = ARROW_STEPS[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const isSideways = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
    const along = isSideways && isRightToLeft ? -step : step;
    const next = (picked + along + count) % count;
    setPicked(next);
    cards.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
  }
  return { picked, setPicked, cards, move };
}

type CardsProps = {
  presets: readonly PresetCard[];
  titleId: string;
  pick: ReturnType<typeof usePick>;
  start: () => void;
};

// The cards as one group of radio buttons. It takes focus on its picked card; Enter on a card starts.
function PickerCards({ presets, titleId, pick, start }: CardsProps): ReactNode {
  const { cards } = pick;
  useEffect(() => {
    cards.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus();
  }, [cards]);
  function onKeyDown(event: KeyboardEvent): void {
    pick.move(event);
    if (event.key !== 'Enter') return;
    event.preventDefault();
    start();
  }
  return (
    <div
      ref={cards}
      className="rbs-picker-cards"
      role="radiogroup"
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
    >
      {presets.map((preset, index) => (
        <PickerCard
          key={preset.id}
          preset={preset}
          isPicked={index === pick.picked}
          pick={() => {
            pick.setPicked(index);
          }}
        />
      ))}
    </div>
  );
}

function PickerActions(props: { findText: FindText; start: () => void; skip: () => void }) {
  const { findText } = props;
  return (
    <div className="rbs-picker-actions">
      <button type="button" className="rbs-picker-start" onClick={props.start}>
        {findText('window.start.begin')}
      </button>
      <button type="button" className="rbs-picker-skip" onClick={props.skip}>
        {findText('window.start.skipPicker')}
      </button>
    </div>
  );
}

/** "Who's making today?": the first-run picker over the whole page. Each preset is a card with a picture;
    the arrow keys pick one and Enter or Start chooses it. Skip keeps the default preset, which is picked first. */
export function Welcome({
  presets,
  findText,
  choose,
  defaultPreset,
  skip,
}: WelcomeProps): ReactNode {
  const titleId = useId();
  const pick = usePick(presets, defaultPreset, findText);
  const { isLeaving, leaveThen } = useLeave(LEAVE_TIMES);
  function start(): void {
    const preset = presets[pick.picked];
    if (preset === undefined) return;
    leaveThen(() => {
      choose(preset.id);
    });
  }
  return (
    <div
      className="rbs-picker"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-leaving={isLeaving ? true : undefined}
    >
      <StartBrand findText={findText} />
      <h1 id={titleId}>{findText('window.start.pickerTitle')}</h1>
      <p className="rbs-picker-about">{findText('window.start.pickerAbout')}</p>
      <PickerCards presets={presets} titleId={titleId} pick={pick} start={start} />
      <PickerActions
        findText={findText}
        start={start}
        skip={() => {
          leaveThen(skip);
        }}
      />
      <p className="rbs-picker-help">{findText('window.start.pickerHelp')}</p>
    </div>
  );
}

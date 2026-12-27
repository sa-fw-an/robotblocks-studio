import type { CSSProperties } from 'react';
import { Icon, NOTCH_DEPTH, PLUG_WIDTH, ROW_HEIGHT, TEXT_PADDING } from '@rbs/plugin-api';
import { useSlotKeyboard } from '../access/access-hooks';
import type { BlockLook } from '../block-looks';
import { blockColorVariables, uiColorVariable } from '../themes/theme';
import type { BlockActions } from './block-view';
import { FileFaceView } from './file-face-view';
import type { BlockBox, SlotBox } from './layout-types';
import { shortText } from './slot-text';

const EMPTY_SLOT_FILL_PERCENT = 60;
// The red badge sits on the block's top right corner, half over its edge.
const HIDDEN_FAILURE_INSET = 12;

/** Colours come only from the theme's CSS variables. A placeholder is grey. */
export function outlineStyle(look: BlockLook | undefined, isRunning: boolean): CSSProperties {
  if (look === undefined) {
    return {
      fill: `var(${uiColorVariable('border')})`,
      stroke: `var(${uiColorVariable('muted')})`,
    };
  }
  const colors = blockColorVariables(look.colorName);
  const glow = isRunning ? `drop-shadow(0 0 6px var(${colors.highlight}))` : undefined;
  return { fill: `var(${colors.fill})`, stroke: `var(${colors.stroke})`, filter: glow };
}

// Words drawn on a block are a picture: the CSS shows `data-words`, and the block's own name says them,
// so a block's name always holds the words a reader sees (WCAG 2.5.3).
function DrawnWords(props: { className: string; words: string; style: CSSProperties }) {
  const style = { lineHeight: `${ROW_HEIGHT}px`, ...props.style };
  return <span className={props.className} data-words={props.words} style={style} />;
}

/** A slot's short name, small beside it inside the block, when the block has two or more slots. */
export function SlotName(props: { box: BlockBox; slot: SlotBox }) {
  const { box, slot } = props;
  if (slot.name === undefined) return null;
  const right = box.width - box.bodyWidth + PLUG_WIDTH + TEXT_PADDING;
  return (
    <DrawnWords
      className="rbs-slot-name"
      words={slot.name}
      style={{ top: slot.y - box.y, right }}
    />
  );
}

type SlotProps = { box: BlockBox; slot: SlotBox; isTarget: boolean; actions: BlockActions };
type SlotFocusProps = ReturnType<typeof useSlotKeyboard> | { tabIndex: -1 };

// The keyboard stands on a whole slot, so only the first item of a slot that grows takes focus.
function takesFocus(slot: SlotBox): boolean {
  return slot.index === undefined || slot.index === 0;
}

/** A slot's place for the keyboard: its value box, or a small spot at the plug of a plugged-in Value. */
export function SlotSpot(props: SlotProps) {
  const { box, slot } = props;
  const keyboard = useSlotKeyboard(box.id, slot.slot);
  const focusProps: SlotFocusProps = takesFocus(slot) ? keyboard : { tabIndex: -1 };
  if (slot.plugged === undefined) return <ValueBox {...props} focusProps={focusProps} />;
  return (
    <span
      {...focusProps}
      className="rbs-plugged-slot"
      style={{ left: slot.x - box.x, top: slot.y - box.y, height: ROW_HEIGHT }}
    />
  );
}

function valueBoxClass(slot: SlotBox, isTarget: boolean): string {
  const classes = ['rbs-value-box'];
  if (slot.isWholeBlock) classes.push('is-whole-block');
  if (slot.isEmpty) classes.push('is-empty');
  if (isTarget) classes.push('is-target');
  return classes.join(' ');
}

/** A typed value as a value box: softly rounded corners, a plug, the value in the middle.
 * A tap opens its picker; a drag pulls the value out as a block of its own. */
function ValueBox(props: SlotProps & { focusProps: SlotFocusProps }) {
  const { box, slot, isTarget, actions } = props;
  return (
    <button
      type="button"
      className={valueBoxClass(slot, isTarget)}
      style={valueBoxPlace(box, slot)}
      aria-label={`${slot.name ?? slot.slot}: ${slot.fullText}`}
      {...props.focusProps}
      title={slot.fullText}
      data-slot={slot.slot}
      onPointerDown={(event) => {
        actions.onValuePress(box, slot, event);
      }}
      onClick={(event) => {
        actions.onSlotClick(box, slot, event.detail === 0);
      }}
    >
      <ValueBoxDrawing box={box} slot={slot} />
    </button>
  );
}

function valueBoxPlace(box: BlockBox, slot: SlotBox): CSSProperties {
  return { left: slot.x - box.x, top: slot.y - box.y, width: slot.boxWidth, height: ROW_HEIGHT };
}

// A value box with no words, like empty text, is drawn as a dent, a shade between the block's fill and outline.
// An empty file slot has words, "Choose a picture", so it is drawn like a filled box with a hint in it.
function valueBoxColors(box: BlockBox, slot: SlotBox): CSSProperties {
  const stroke = outlineStyle(box.look, false).stroke;
  // An empty slot is a hole: the window shows through it, inside a dashed outline.
  if (slot.isEmpty) return { fill: `var(${uiColorVariable('bg')})`, stroke };
  const panel = { fill: `var(${uiColorVariable('panel')})`, stroke };
  if (slot.fullText !== '' || box.look === undefined) return panel;
  const colors = blockColorVariables(box.look.colorName);
  const dent = `color-mix(in srgb, var(${colors.fill}) ${EMPTY_SLOT_FILL_PERCENT}%, var(${colors.stroke}))`;
  return { fill: dent, stroke };
}

// A plain value block draws its value on its own body, so its value box has no outline.
function ValueBoxDrawing(props: { box: BlockBox; slot: SlotBox }) {
  const { box, slot } = props;
  return (
    <>
      {slot.isWholeBlock ? null : (
        <svg width={slot.boxWidth} height={ROW_HEIGHT} aria-hidden="true">
          <path d={slot.boxOutline} style={valueBoxColors(box, slot)} />
        </svg>
      )}
      {slot.file === undefined ? (
        <span aria-hidden="true" style={{ lineHeight: `${ROW_HEIGHT}px` }}>
          {shortText(slot.fullText)}
        </span>
      ) : (
        <FileFaceView face={slot.file} fullText={slot.fullText} />
      )}
    </>
  );
}

/** A block drawn only to be looked at, in the palette or under the pointer while dragging. It has no buttons; what holds it gives the name. */
export function BlockPicture(props: { box: BlockBox; isPreview?: boolean }) {
  const { box } = props;
  const classes = ['rbs-block'];
  if (box.look === undefined) classes.push('is-placeholder');
  if (props.isPreview === true) classes.push('is-preview');
  return (
    <div
      className={classes.join(' ')}
      aria-hidden="true"
      style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
    >
      <svg className="rbs-outline" width={box.bodyWidth} height={box.height + NOTCH_DEPTH}>
        <path d={box.outline} style={outlineStyle(box.look, false)} />
      </svg>
      <BlockWords box={box} />
      {box.hidden === undefined ? null : (
        <span className="rbs-hidden-count" style={hiddenCountPlace(box)}>
          <HiddenCountWords box={box} />
        </span>
      )}
      {box.slots.map((slot) =>
        slot.plugged === undefined ? (
          <span
            key={`${slot.slot} ${slot.index ?? ''}`}
            className={valueBoxClass(slot, false)}
            style={valueBoxPlace(box, slot)}
          >
            <ValueBoxDrawing box={box} slot={slot} />
          </span>
        ) : null,
      )}
    </div>
  );
}

/** The label on the left, and a label row for each mouth when there are two or more. */
export function BlockWords(props: { box: BlockBox }) {
  const { box } = props;
  const isValue = box.shape === 'value' || box.shape === 'yes-no';
  const labelLeft = (isValue ? PLUG_WIDTH : 0) + TEXT_PADDING;
  return (
    <>
      <DrawnWords
        className="rbs-block-label"
        words={box.label}
        style={{ left: labelLeft, top: box.labelY - box.y }}
      />
      {box.mouths.map((mouth) =>
        mouth.label === undefined ? null : (
          <DrawnWords
            key={mouth.mouth}
            className="rbs-block-label"
            words={mouth.label}
            style={{ left: TEXT_PADDING, top: mouth.labelY - box.y }}
          />
        ),
      )}
    </>
  );
}

type WarningBadgeProps = { id: string; box: BlockBox; words: string; actions: BlockActions };

/** A small yellow badge; tapping it shows "This works best inside…". */
// Out of the Tab order, so the workspace stays one Tab stop; the block's description reads it.
export function WarningBadge(props: WarningBadgeProps) {
  return (
    <button
      id={props.id}
      type="button"
      tabIndex={-1}
      className="rbs-warning-badge"
      aria-label={props.words}
      onPointerDown={(event) => {
        event.stopPropagation();
      }}
      onClick={() => {
        props.actions.onWarningTap(props.box);
      }}
    />
  );
}

/** A small badge on the block that plays again and again. The block's description reads its words. */
export function LoopedBadge(props: { id: string; words: string | undefined }) {
  if (props.words === undefined) return null;
  return (
    <span id={props.id} className="rbs-looped-badge" role="img" aria-label={props.words}>
      <Icon name="loop" />
    </span>
  );
}

/** Where the "…3" badge sits on a collapsed block: just after its label. */
export function hiddenCountPlace(box: BlockBox): CSSProperties {
  return { left: box.hidden?.left, width: box.hidden?.width, top: box.labelY - box.y };
}

/** The badge's words, drawn as a picture like the label: the block's own name says how many blocks are hidden. */
export function HiddenCountWords(props: { box: BlockBox }) {
  return <span aria-hidden="true" data-words={props.box.hidden?.words} />;
}

type FailureBadgeProps = { id: string; box: BlockBox; words: string | undefined };

/** A small red badge on a collapsed block that hides a failed block. The block's description reads its words. */
export function HiddenFailureBadge(props: FailureBadgeProps) {
  if (props.words === undefined) return null;
  return (
    <span
      id={props.id}
      className="rbs-hidden-failure"
      style={{ left: props.box.bodyWidth - HIDDEN_FAILURE_INSET }}
      role="img"
      aria-label={props.words}
    />
  );
}

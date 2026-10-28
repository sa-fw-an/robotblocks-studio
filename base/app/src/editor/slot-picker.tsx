import type { PlainValue } from '@rbs/plugin-api';
import { useAccess } from '../access/access-provider';
import type { SlotPlace } from '../editor-view';
import { PickerHost } from '../pickers/picker-host';
import type { ScreenBox } from '../pickers/picker-place';
import type { BlockEditor } from './block-editor';

// The slot's value box as drawn now, so the picker opens next to it (08 §11.1).
// A hidden optional slot being added has no box yet, so its picker opens next to the block.
function findSlotBox(editor: BlockEditor, place: SlotPlace): ScreenBox | undefined {
  const block = editor.elements.workspace?.querySelector(`[data-block="${place.block}"]`);
  const slot = block?.querySelector(`[data-slot="${place.slot}"]`) ?? block;
  if (slot === null || slot === undefined) return undefined;
  const { left, top, width, height } = slot.getBoundingClientRect();
  return { left, top, width, height };
}

// One picked value is one "change value" edit step (08 §11.1).
function commitSlot(
  editor: BlockEditor,
  place: SlotPlace,
  before: PlainValue,
  after: PlainValue,
): void {
  editor.source.apply({
    label: 'editor.steps.setSlot',
    source: 'user',
    changes: [{ kind: 'setSlot', id: place.block, slot: place.slot, before, after }],
    focus: [place.block],
  });
}

/** The picker for the open slot, from the slot type's picker, next to the slot (08 §11). */
export function SlotPicker(props: { editor: BlockEditor }) {
  const { editor } = props;
  const { announcer } = useAccess().state;
  return (
    <PickerHost
      view={editor.view}
      source={editor.source}
      registry={editor.registry}
      findText={editor.findText}
      announcer={announcer}
      measureText={editor.measureText}
      apiFor={editor.apiFor}
      findSlotBox={(place) => findSlotBox(editor, place)}
      onCommit={(place, before, after) => {
        commitSlot(editor, place, before, after);
      }}
    />
  );
}

import type { Position, Project } from '@rbs/plugin-api';
import { useStore } from 'zustand';
import type { SlotPlace } from '../editor-view';
import type { BlockEditor } from './block-editor';
import { ROW_HEIGHT } from './geometry';

// Just under the slot, in the world.
function findPickerPlace(
  editor: BlockEditor,
  project: Project,
  place: SlotPlace,
): Position | undefined {
  for (const stack of editor.layoutsFor(project)) {
    const box = stack.boxes.find((candidate) => candidate.id === place.block);
    const slot = box?.slots.find((candidate) => candidate.slot === place.slot);
    if (slot !== undefined) return { x: stack.x + slot.x, y: stack.y + slot.y + ROW_HEIGHT };
  }
  return undefined;
}

/** Where an open slot's picker goes: next to the slot (08 §11.1). The join mounts the slot type's picker here. */
export function PickerMount(props: { editor: BlockEditor; project: Project }) {
  const { editor, project } = props;
  const openPicker = useStore(editor.view, (state) => state.openPicker);
  const at = openPicker === undefined ? undefined : findPickerPlace(editor, project, openPicker);
  if (openPicker === undefined || at === undefined) return null;
  const blockName = project.blocks[openPicker.block]?.name ?? '';
  const slotType = editor.findLook(blockName)?.definition.slots?.[openPicker.slot]?.type;
  const close = (): void => {
    editor.view.setState({ openPicker: undefined });
  };
  return (
    <div
      role="dialog"
      aria-label={editor.findText('editor.picker')}
      className="rbs-picker-mount"
      data-testid="picker-mount"
      data-slot-type={slotType}
      style={{ left: at.x, top: at.y }}
      onPointerDown={(event) => {
        event.stopPropagation();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') close();
      }}
    >
      <button type="button" onClick={close}>
        {editor.findText('editor.close')}
      </button>
    </div>
  );
}

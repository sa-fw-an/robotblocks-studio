import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ComponentType } from 'react';
import { useStore } from 'zustand';
import type { Registry } from '@rbs/kernel';
import type { PickerProps, PlainValue } from '@rbs/plugin-api';
import type { EditorViewStore, SlotPlace } from '../editor-view';
import { useFocusReturn } from '../focus-return';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import { findOpenSlot } from './open-slot';
import type { OpenSlot } from './open-slot';
import { findPicker } from './find-picker';
import { PickerPanel } from './picker-panel';
import type { ScreenBox } from './picker-place';
import { PickerWordsContext } from './picker-words';

type PickerHostProps = {
  view: EditorViewStore;
  source: ProjectSource;
  registry: Registry;
  findText: FindText;
  // Where the slot is drawn now, so the picker opens next to it.
  findSlotBox: (place: SlotPlace) => ScreenBox | undefined;
  // Called once per committed change; the caller makes it one `setSlot` edit step (05 §4.3).
  onCommit: (place: SlotPlace, before: PlainValue, after: PlainValue) => void;
};

type OpenPickerProps = Omit<PickerHostProps, 'view' | 'source' | 'registry'> & {
  place: SlotPlace;
  openSlot: OpenSlot;
  Picker: ComponentType<PickerProps>;
  close: () => void;
};

// Plain data from the project, so comparing the JSON text is enough.
function isSameValue(first: PlainValue, second: PlainValue): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

function OpenPicker({ place, openSlot, Picker, close, findText, ...host }: OpenPickerProps) {
  // Measured once, when the picker opens.
  const [slotBox] = useState(() => host.findSlotBox(place));
  const lastPreview = useRef<{ value: PlainValue } | undefined>(undefined);
  useFocusReturn();
  const findOptionWord = (id: string) => findText(`${openSlot.blockName}.options.${id}`);

  function commit(value: PlainValue): void {
    if (!isSameValue(value, openSlot.value)) host.onCommit(place, openSlot.value, value);
    close();
  }

  // Tapping away commits what was last picked (08 §11.1).
  function tapAway(): void {
    if (lastPreview.current === undefined) close();
    else commit(lastPreview.current.value);
  }

  return (
    <PickerPanel
      label={findText(`${openSlot.blockName}.slots.${place.slot}`)}
      slotBox={slotBox}
      onTapAway={tapAway}
      onEscape={close}
    >
      <PickerWordsContext.Provider value={{ findText, findOptionWord }}>
        <Picker
          value={openSlot.value}
          rules={openSlot.definition.rules ?? {}}
          quickPicks={openSlot.quickPicks}
          options={openSlot.definition.options}
          preview={(value) => {
            lastPreview.current = { value };
          }}
          commit={commit}
          cancel={close}
        />
      </PickerWordsContext.Provider>
    </PickerPanel>
  );
}

/** Shows the picker for the slot in the editor view's `openPicker`, next to that slot. One at a time (08 §11). */
export function PickerHost({ view, source, registry, ...host }: PickerHostProps) {
  const place = useStore(view, (state) => state.openPicker);
  const subscribe = useCallback((listener: () => void) => source.subscribe(listener), [source]);
  const project = useSyncExternalStore(subscribe, () => source.read());
  const openSlot = place === undefined ? undefined : findOpenSlot(project, registry, place);
  const slotType = openSlot?.definition.type;
  const Picker = useMemo(
    () => (slotType === undefined ? undefined : findPicker(slotType, registry)),
    [slotType, registry],
  );
  const isGone = place !== undefined && (openSlot === undefined || Picker === undefined);

  // The block was deleted, or its plugin turned off: the picker closes without saving (08 §16).
  useEffect(() => {
    if (isGone) view.setState({ openPicker: undefined });
  }, [isGone, view]);

  if (place === undefined || openSlot === undefined || Picker === undefined) return null;
  return (
    <OpenPicker
      key={`${place.block} ${place.slot}`}
      place={place}
      openSlot={openSlot}
      Picker={Picker}
      close={() => {
        view.setState({ openPicker: undefined });
      }}
      {...host}
    />
  );
}

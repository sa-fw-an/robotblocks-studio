import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ComponentType } from 'react';
import { useStore } from 'zustand';
import type { Registry } from '@rbs/kernel';
import type { PickerParts, PickerProps, PlainValue, PluginApi } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import type { EditorViewStore, SlotPlace } from '../editor-view';
import type { MeasureText } from '../editor/layout-types';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import { findOpenSlot } from './open-slot';
import type { OpenSlot } from './open-slot';
import { findPicker } from './find-picker';
import { PickerPanel } from './picker-panel';
import type { ScreenBox } from './picker-place';
import { PickerWordsContext } from './picker-words';
import { Wheel } from './wheel';

type PickerHostProps = {
  view: EditorViewStore;
  source: ProjectSource;
  registry: Registry;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  measureText: MeasureText;
  // The api of a plugin that is on, handed to its pickers (08 §11.1).
  apiFor: (plugin: string) => PluginApi;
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

const PICKER_PARTS: PickerParts = { Wheel };

function pluginOf(fullName: string): string {
  return fullName.split('.')[0] ?? fullName;
}

// A plugin's slot type, like `stage.color`, has a dot; a base slot type has none (04 §5.2).
function pickerPluginOf(openSlot: OpenSlot): string {
  const slotType = openSlot.definition.type;
  return slotType.includes('.') ? pluginOf(slotType) : pluginOf(openSlot.blockName);
}

// Plain data from the project, so comparing the JSON text is enough.
function isSameValue(first: PlainValue, second: PlainValue): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

// A picker ends with a commit, a cancel, or a tap away (or the sheet's close) that commits what was last picked (08 §11.1).
function usePickerEnding({ place, openSlot, close, onCommit }: OpenPickerProps) {
  const lastPreview = useRef<{ value: PlainValue } | undefined>(undefined);
  function commit(value: PlainValue): void {
    if (!isSameValue(value, openSlot.value)) onCommit(place, openSlot.value, value);
    close();
  }
  function tapAway(): void {
    if (lastPreview.current === undefined) close();
    else commit(lastPreview.current.value);
  }
  function preview(value: PlainValue): void {
    lastPreview.current = { value };
  }
  return { commit, tapAway, preview };
}

function OpenPicker(props: OpenPickerProps) {
  const { place, openSlot, Picker, close, findText, announcer, measureText } = props;
  // Measured once, when the picker opens.
  const [slotBox] = useState(() => props.findSlotBox(place));
  const { commit, tapAway, preview } = usePickerEnding(props);
  const findOptionWord = (id: string) => findText(`${openSlot.blockName}.options.${id}`);

  return (
    <PickerPanel
      label={findText(`${openSlot.blockName}.slots.${place.slot}`)}
      closeLabel={findText('pickers.close')}
      slotBox={slotBox}
      onTapAway={tapAway}
      onEscape={close}
    >
      <PickerWordsContext.Provider value={{ findText, findOptionWord, announcer, measureText }}>
        <Picker
          value={openSlot.value}
          rules={openSlot.definition.rules ?? {}}
          quickPicks={openSlot.quickPicks}
          options={openSlot.definition.options}
          pickerOptions={openSlot.definition.pickerOptions ?? {}}
          api={props.apiFor(pickerPluginOf(openSlot))}
          parts={PICKER_PARTS}
          preview={preview}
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

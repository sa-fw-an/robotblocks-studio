import { useMemo } from 'react';
import { useStore } from 'zustand';
import { templateTextKey } from '../palette-list';
import type { BlockEditor } from './block-editor';
import type { BlockBox, StackLayout } from './layout-types';
import { PaletteFrame, PaletteRow } from './palette-blocks';
import type { PaletteRowPlace } from './palette-blocks';
import { templateToMoving } from './template-blocks';

// A block's label and the values it shows, like "set color red".
function boxWords(box: BlockBox): string {
  return [box.label, ...box.slots.map((slot) => slot.fullText)].filter(Boolean).join(' ');
}

// The template's words, then each block it drops in: what a screen reader reads for the picture (08 §14).
function templateName(words: string, layout: StackLayout): string {
  return `${words}: ${layout.boxes.map(boxWords).join(', ')}`;
}

// Drawn from new blocks laid out once; the drag and the tap each make their own, with new ids.
function useTemplateLayout(editor: BlockEditor, fullName: string) {
  return useMemo(() => {
    const project = editor.source.read();
    const moving = templateToMoving(editor.registry, project, fullName);
    return moving === undefined ? undefined : editor.layoutMoving(project, moving);
  }, [editor, fullName]);
}

/** One template in the palette tree: its words over the stack it drops in, all as one edit step (04 §11.2, 08 §5). */
export function PaletteTemplate(props: PaletteRowPlace & { fullName: string }) {
  const { editor, fullName } = props;
  const layout = useTemplateLayout(editor, fullName);
  const scale = useStore(editor.workspace, (state) => state.blockScale);
  if (layout === undefined) return null;
  const words = editor.findText(templateTextKey(fullName));
  return (
    <PaletteRow
      {...props}
      makeMoving={() => templateToMoving(editor.registry, editor.source.read(), fullName)}
      adding={{ kind: 'template', fullName }}
    >
      <span className="rbs-template-name" aria-hidden="true">
        {words}
      </span>
      <PaletteFrame layout={layout} scale={scale} />
      <span className="rbs-palette-name">{templateName(words, layout)}</span>
    </PaletteRow>
  );
}

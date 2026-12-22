import { useMemo } from 'react';
import { useStore } from 'zustand';
import type { TemplateBlock } from '@rbs/plugin-api';
import { templateTextKey } from '../palette-list';
import type { BlockEditor } from './block-editor';
import type { StackLayout } from './layout-types';
import { boxWords, PaletteFrame, PaletteRow, stackWords } from './palette-blocks';
import type { PaletteRowPlace } from './palette-blocks';
import { stackToMoving, templateToMoving } from './template-blocks';

// The template's words, then each block it drops in: what a screen reader reads for the picture.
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

/** One template in the palette tree: its words over the stack it drops in, all as one edit step. */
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

/** One project template in the palette tree, like "do jump": just the stack it drops in, with no words over it. */
export function ProjectTemplateRow(props: PaletteRowPlace & { block: TemplateBlock }) {
  const { editor, block } = props;
  const makeMoving = () => stackToMoving(editor.registry, editor.source.read(), block);
  const scale = useStore(editor.workspace, (state) => state.blockScale);
  const layout = useMemo(() => {
    const moving = makeMoving();
    return moving === undefined ? undefined : editor.layoutMoving(editor.source.read(), moving);
  }, [editor, block]);
  if (layout === undefined) return null;
  return (
    <PaletteRow
      {...props}
      makeMoving={makeMoving}
      adding={{ kind: 'projectTemplate', fullName: block.name, block }}
    >
      <PaletteFrame layout={layout} scale={scale} />
      <span className="rbs-palette-name">{stackWords(layout)}</span>
    </PaletteRow>
  );
}

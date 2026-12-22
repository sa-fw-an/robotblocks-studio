import './block-example.css';
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { useStore } from 'zustand';
import { listTemplateBlocks } from '@rbs/kernel';
import type { TemplateBlock } from '@rbs/plugin-api';
import { fillWords } from '../window/language-files';
import type { BlockEditor } from './block-editor';
import { PaletteFrame, stackWords, usePaletteRowPress } from './palette-blocks';
import { stackToMoving } from './template-blocks';

// Every block the palettes show: their blocks, and the blocks inside their templates.
function listShownBlocks(editor: BlockEditor): Set<string> {
  const entries = editor.palettes.flatMap((group) =>
    group.palettes.flatMap((palette) => palette.entries),
  );
  return new Set(
    entries.flatMap((entry) => {
      if (entry.kind === 'block') return [entry.fullName];
      const template = editor.registry.templates.get(entry.fullName);
      return template === undefined
        ? []
        : listTemplateBlocks(template.block).map((block) => block.name);
    }),
  );
}

/** Whether the palettes show every block a stack uses. Like a template, an example can be taken out only then. */
export function isStackShown(editor: BlockEditor, stack: TemplateBlock): boolean {
  const shown = listShownBlocks(editor);
  return listTemplateBlocks(stack).every((block) => shown.has(block.name));
}

/** A stack laid out once to draw; a drag or a tap each make their own new blocks, with new ids. Undefined while a block it uses is off. */
export function useStackLayout(editor: BlockEditor, example: TemplateBlock) {
  return useMemo(() => {
    const project = editor.source.read();
    const moving = stackToMoving(editor.registry, project, example);
    return moving === undefined ? undefined : editor.layoutMoving(project, moving);
  }, [editor, example]);
}

type ExampleStackProps = {
  editor: BlockEditor;
  example: TemplateBlock;
  // What the example is for, like a block's label, for screen readers.
  name: string;
  // The help around the example makes way once its blocks are taken out, so the drop spot shows.
  onTakenOut: () => void;
};

/** A small stack to drag out, or tap to add, as one edit step. */
export function ExampleStack({ editor, example, name, onTakenOut }: ExampleStackProps): ReactNode {
  const layout = useStackLayout(editor, example);
  const scale = useStore(editor.workspace, (state) => state.blockScale);
  const makeMoving = () => stackToMoving(editor.registry, editor.source.read(), example);
  const press = usePaletteRowPress(editor, makeMoving, onTakenOut);
  if (layout === undefined) return null;
  return (
    <div className="rbs-block-example">
      <span className="rbs-block-example-title">{editor.findText('editor.example.title')}</span>
      <button type="button" className="rbs-block-example-stack" {...press}>
        {/* Named by its hidden words, which say what the picture shows, so the picture is not read again. */}
        <span aria-hidden="true">
          <PaletteFrame layout={layout} scale={scale} />
        </span>
        <span className="rbs-block-example-name">
          {fillWords(editor.findText('editor.example.add'), {
            block: name,
            words: stackWords(layout),
          })}
        </span>
      </button>
    </div>
  );
}

type BlockExampleProps = {
  editor: BlockEditor;
  // The full name of the block whose example this is.
  fullName: string;
  onTakenOut: () => void;
};

/** A block's example in its help, while the palettes show its blocks. */
export function BlockExample({ editor, fullName, onTakenOut }: BlockExampleProps): ReactNode {
  const look = editor.findLook(fullName);
  const example = look?.definition.example;
  if (example === undefined || !isStackShown(editor, example)) return null;
  const name = look?.text.label ?? fullName;
  return <ExampleStack editor={editor} example={example} name={name} onTakenOut={onTakenOut} />;
}

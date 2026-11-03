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

// Every block the palettes show: their blocks, and the blocks inside their templates (03 §10.2, 04 §11.2).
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

// Like a template, an example shows only while every block it uses is on and shown (04 §11.2).
function findShownExample(editor: BlockEditor, fullName: string): TemplateBlock | undefined {
  const example = editor.findLook(fullName)?.definition.example;
  if (example === undefined) return undefined;
  const shown = listShownBlocks(editor);
  const isShown = listTemplateBlocks(example).every((block) => shown.has(block.name));
  return isShown ? example : undefined;
}

// Laid out once to draw; a drag or a tap each make their own new blocks, with new ids.
function useExampleLayout(editor: BlockEditor, example: TemplateBlock | undefined) {
  return useMemo(() => {
    if (example === undefined) return undefined;
    const project = editor.source.read();
    const moving = stackToMoving(editor.registry, project, example);
    return moving === undefined ? undefined : editor.layoutMoving(project, moving);
  }, [editor, example]);
}

type BlockExampleProps = {
  editor: BlockEditor;
  // The full name of the block whose example this is.
  fullName: string;
  // The help around the example makes way once its blocks are taken out, so the drop spot shows.
  onTakenOut: () => void;
};

/** A block's example in its help: a small stack to drag out, or tap to add, as one edit step (04 §3, 09 §11.1). */
export function BlockExample({ editor, fullName, onTakenOut }: BlockExampleProps): ReactNode {
  const example = findShownExample(editor, fullName);
  const layout = useExampleLayout(editor, example);
  const scale = useStore(editor.workspace, (state) => state.blockScale);
  const makeMoving = () =>
    example === undefined
      ? undefined
      : stackToMoving(editor.registry, editor.source.read(), example);
  const press = usePaletteRowPress(editor, makeMoving, onTakenOut);
  if (layout === undefined) return null;
  const label = editor.findLook(fullName)?.text.label ?? fullName;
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
            block: label,
            words: stackWords(layout),
          })}
        </span>
      </button>
    </div>
  );
}

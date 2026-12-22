import { useMemo } from 'react';
import {
  BlockHelpList,
  Guide,
  HiddenProblemNotice,
  PaletteBar,
  Workspace,
  drawEditorBlocks,
  findAddStartBlock,
  findMergeSpot,
  findToolOfStack,
  hideOrShowBlocks,
  listPalettes,
  makeBlockEditor,
  makeFragments,
  makePageTextMeasurer,
  showBlock,
} from '@rbs/app';
import type { AppWindowProps, BlockEditor, FindText } from '@rbs/app';
import { isBlockShown } from '@rbs/kernel';
import type { BlockId } from '@rbs/plugin-api';
import type { AppParts } from './AppRoot';
import type { KernelSnapshot } from './kernel-snapshot';
import type { PluginSetView } from './plugin-set';

// A click on a tool block opens its tool instead of running anything.
function runOrOpenTool(parts: AppParts, kernel: KernelSnapshot, top: BlockId): void {
  const findBlock = (fullName: string) => kernel.registry.blocks.get(fullName);
  const tool = findToolOfStack(parts.source.read(), findBlock, top);
  if (tool === undefined) void parts.run.runStack(top);
  else parts.toolStore.open(tool, { openedFrom: top });
}

/** The block editor. A new language or a rebuild lays every block out again, so the editor is made again.
 * Its state is made once, in startApp, so the selection, trash, zoom and run feedback stay. */
export function useEditor(
  parts: AppParts,
  set: PluginSetView,
  kernel: KernelSnapshot,
  findText: FindText,
): BlockEditor {
  const { source, storage } = parts;
  const { base, preset } = set;
  return useMemo(
    () =>
      makeBlockEditor(
        {
          source,
          registry: kernel.registry,
          apiFor: kernel.apiFor,
          findText,
          palettes: listPalettes(kernel, findText, (name) => isBlockShown(preset, name)),
          view: parts.view,
          measureText: makePageTextMeasurer(),
          runStack: (top) => {
            runOrOpenTool(parts, kernel, top);
          },
          fragments: makeFragments({
            setup: base.programSetup,
            readProject: () => source.read(),
            storedAssetHashes: () => storage.storedAssetHashes(),
            reportProblems: (problems) => {
              parts.openReport.show(problems);
            },
          }),
          userSettings: parts.userSettings,
          readAsset: (asset) => base.assets.read(asset),
        },
        parts.editorState,
      ),
    [parts, base, kernel, preset, source, storage, findText],
  );
}

type EditorViews = Pick<
  AppWindowProps,
  | 'hiddenProblem'
  | 'showBlock'
  | 'addStartBlock'
  | 'hideOrShowBlocks'
  | 'palettes'
  | 'workspace'
  | 'guide'
  | 'blockHelp'
  | 'blocksPicture'
  | 'mergeSpot'
>;

/** The parts of the window that the block editor draws. */
export function editorViews(parts: AppParts, editor: BlockEditor): EditorViews {
  return {
    hiddenProblem: (showBlocks) => <HiddenProblemNotice editor={editor} showBlocks={showBlocks} />,
    showBlock: (block) => {
      showBlock(editor, block);
    },
    addStartBlock: findAddStartBlock(editor),
    hideOrShowBlocks: () => {
      hideOrShowBlocks(editor);
    },
    palettes: <PaletteBar editor={editor} userSettings={parts.userSettings} />,
    workspace: <Workspace editor={editor} />,
    guide:
      editor.registry.helpPages.size === 0
        ? undefined
        : (showBlocks) => <Guide editor={editor} showBlocks={showBlocks} />,
    blockHelp: (showBlocks) => <BlockHelpList editor={editor} showBlocks={showBlocks} />,
    blocksPicture: (project) => drawEditorBlocks(editor, project ?? parts.source.read()),
    mergeSpot: () => findMergeSpot(editor.layoutsFor(parts.source.read())),
  };
}

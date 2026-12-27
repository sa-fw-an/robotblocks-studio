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
  playFromBlock,
  showBlock,
} from '@rbs/app';
import type { AppWindowProps, BlockEditor, FindText } from '@rbs/app';
import { isBlockShown } from '@rbs/kernel';
import type { Preset } from '@rbs/kernel';
import { pluginOfName } from '@rbs/plugin-api';
import type { BlockId } from '@rbs/plugin-api';
import type { AppParts } from './AppRoot';
import { CATALOG_INFOS } from './PluginsSettings';
import type { KernelSnapshot } from './kernel-snapshot';
import type { PluginSetView } from './plugin-set';

// A click on a tool block opens its tool instead of running anything.
function runOrOpenTool(parts: AppParts, kernel: KernelSnapshot, top: BlockId): void {
  const findBlock = (fullName: string) => kernel.registry.blocks.get(fullName);
  const tool = findToolOfStack(parts.source.read(), findBlock, top);
  if (tool === undefined) void parts.run.runStack(top);
  else parts.toolStore.open(tool, { openedFrom: top });
}

type EditorNeeds = {
  kernel: KernelSnapshot;
  findText: FindText;
  // Their blocks leave the palettes, but a project that has them still shows them.
  hiddenPlugins: ReadonlySet<string>;
};

// A preset can leave out single blocks, and a hidden plugin's blocks are all left out.
function listShownPalettes(preset: Preset, { kernel, findText, hiddenPlugins }: EditorNeeds) {
  return listPalettes(
    kernel,
    findText,
    (name) => isBlockShown(preset, name) && !hiddenPlugins.has(pluginOfName(name)),
  );
}

// A grey block's plugin, with its switch, when this app has the plugin but it is off.
function makeOffPluginFinder(
  { pluginSet }: AppParts,
  { base }: PluginSetView,
  findText: FindText,
): BlockEditor['findOffPlugin'] {
  return (name) => {
    const info = CATALOG_INFOS.find((known) => known.name === name);
    const isOn = base.kernel.plugins.some((plugin) => plugin.info.name === name);
    if (info === undefined || isOn) return undefined;
    return {
      title: findText(info.title),
      turnOn: () => {
        pluginSet.turnOn([name]);
      },
    };
  };
}

/** The block editor. A new language, a server set or taken away, or a rebuild lays every block out again, so the editor is made again.
 * Its state is made once, in startApp, so the selection, trash, zoom and run feedback stay. */
export function useEditor(parts: AppParts, set: PluginSetView, needs: EditorNeeds): BlockEditor {
  const { kernel, findText, hiddenPlugins } = needs;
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
          palettes: listShownPalettes(preset, needs),
          findOffPlugin: makeOffPluginFinder(parts, set, findText),
          view: parts.view,
          measureText: makePageTextMeasurer(),
          runStack: (top) => {
            runOrOpenTool(parts, kernel, top);
          },
          playFrom: (block, isLooping) => {
            const { run, notifications } = parts;
            void playFromBlock({ run, notifications, findText }, block, isLooping);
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
    [parts, base, kernel, preset, source, storage, findText, hiddenPlugins],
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

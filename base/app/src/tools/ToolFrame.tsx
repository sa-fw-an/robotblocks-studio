import { useEffect, useId, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { PluginApi, ToolDefinition, ToolWindow, ToolWindowMode } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import { fillWords } from '../window/language-files';
import type { UserSettings } from '../window/user-settings';
import { ToolBoundary } from './ToolBoundary';
import { ToolHeader } from './ToolHeader';
import { toolSavedSetting } from './tool-place';
import type { ToolMemory, ToolPlace } from './tool-place';
import type { OpenTool, ToolStore } from './tool-store';
import { focusTool, useToolFrame } from './use-tool-frame';
import { moveWindow, resizeWindow } from './use-tool-moves';
import { useToolWork } from './use-tool-work';

/** What every tool window needs from the App. */
export type ToolFrameParts = {
  store: ToolStore;
  findText: FindText;
  userSettings: UserSettings;
  // Copies what a bug report needs about a tool that stopped working.
  copyErrorDetails: (error: unknown) => void;
  project: ProjectSource;
};

/** One open tool, ready to show: its window, its definition and its plugin's api. */
export type ShownTool = { open: OpenTool; definition: ToolDefinition; api: PluginApi };

type ToolFrameProps = ToolFrameParts & {
  shown: ShownTool;
  mode: ToolWindowMode;
  // Stacked by z-index, so a window never moves in the page and keeps its focus.
  layer: number;
  // On a phone only the top sheet shows.
  isHidden: boolean;
  // Put away in the tray. It stays on the page, so the tool keeps its work.
  isMinimized: boolean;
  memory: ToolMemory;
  place: ToolPlace;
  remember: (memory: ToolMemory) => void;
};

type Frame = ReturnType<typeof useToolFrame>;

// What the tool's view may do with its own window.
function makeToolWindow(
  props: ToolFrameProps,
  { savedWork, saveWork }: Pick<ToolWindow, 'savedWork' | 'saveWork'>,
): ToolWindow {
  const { store, userSettings, shown } = props;
  const { tool, openedFrom } = shown.open;
  return {
    openedFrom,
    saved: userSettings.read()[toolSavedSetting(tool)],
    save: (value) => void userSettings.change(toolSavedSetting(tool), value),
    savedWork,
    saveWork,
    setUnsavedWork: (hasUnsavedWork) => {
      store.setUnsavedWork(tool, hasUnsavedWork);
    },
    close: () => {
      store.askToClose(tool);
    },
  };
}

// The room kept under a window that is as tall as its tool needs.
const GAP_BELOW = 16;

function frameStyle(props: ToolFrameProps, frame: Frame): CSSProperties {
  const style: CSSProperties = { zIndex: props.layer };
  if (!frame.isMovable) return style;
  const { x, y, width, height } = frame.moves.shownPlace;
  const place = { ...style, insetInlineStart: x, top: y, width };
  if (height !== undefined) return { ...place, height };
  // In a workspace too low for the tool's smallest height, the window is as tall as the workspace, so its title bar shows.
  const minHeight = `min(${props.shown.definition.minHeight}px, 100%)`;
  return { ...place, minHeight, maxHeight: `calc(100% - ${y + GAP_BELOW}px)` };
}

function CloseQuestion({ store, findText, shown }: ToolFrameProps): ReactNode {
  const title = findText(shown.definition.title);
  return (
    <DialogBox
      role="alertdialog"
      title={title}
      confirm={{
        words: findText('window.tools.closeYes'),
        press: () => {
          store.answerClose(shown.open.tool, true);
        },
      }}
      cancel={{
        words: findText('window.tools.closeNo'),
        press: () => {
          store.answerClose(shown.open.tool, false);
        },
      }}
    >
      <p>{fillWords(findText('window.tools.closeQuestion'), { tool: title })}</p>
    </DialogBox>
  );
}

function MoveQuestion(props: ToolFrameProps & { frame: Frame }): ReactNode {
  const { frame, findText, shown } = props;
  const title = findText(shown.definition.title);
  return (
    <DialogBox
      role="alertdialog"
      title={title}
      confirm={{
        words: findText(props.mode === 'docked' ? 'window.tools.undock' : 'window.tools.dock'),
        press: () => {
          frame.docking.answer(true);
        },
      }}
      cancel={{
        words: findText('storage.cancel'),
        press: () => {
          frame.docking.answer(false);
        },
      }}
    >
      <p>{fillWords(findText('window.tools.moveQuestion'), { tool: title })}</p>
    </DialogBox>
  );
}

function ToolBody(props: ToolFrameProps): ReactNode {
  const { findText, shown } = props;
  const View = shown.definition.view;
  const body = useRef<HTMLDivElement>(null);
  const { tool, openedFrom } = shown.open;
  const work = useToolWork({
    ...props,
    place: { tool, openedFrom },
    label: shown.definition.title,
    hasUnsavedWork: shown.open.hasUnsavedWork,
    forgetBlock: () => {
      props.store.forgetBlock(tool);
    },
  });
  // Drawing the tool again takes away what had focus, so the window takes it, and its keys go on working.
  useEffect(() => {
    const focused = document.activeElement;
    const isFocusLost = focused === document.body || !document.body.contains(focused);
    if (work.changes === 0 || !isFocusLost) return;
    const frame = body.current?.closest<HTMLElement>('.rbs-tool-window');
    if (frame) focusTool(frame);
  }, [work.changes]);
  return (
    <div ref={body} className="rbs-tool-body">
      {/* A new key each time a tool block opens it, or undo changes its work, so the tool is drawn fresh. */}
      <ToolBoundary
        key={`${String(shown.open.openCount)} ${String(work.changes)}`}
        failedWords={findText('window.tools.stopped')}
        closeWords={findText('window.tools.close')}
        reopenWords={findText('window.tools.reopen')}
        copyWords={findText('window.errorDetails.copy')}
        copyDetails={props.copyErrorDetails}
        close={() => {
          props.store.askToClose(shown.open.tool);
        }}
      >
        <View api={shown.api} toolWindow={makeToolWindow(props, work)} />
      </ToolBoundary>
    </div>
  );
}

// The title bar, the move help for screen readers, the tool itself, the resize corner and the close question.
function FrameInside(props: ToolFrameProps & { frame: Frame; titleId: string }): ReactNode {
  const { frame, titleId, findText, shown } = props;
  return (
    <>
      <ToolHeader
        titleId={titleId}
        title={findText(shown.definition.title)}
        description={shown.definition.description}
        icon={shown.definition.icon}
        color={shown.definition.color}
        mode={props.mode}
        isMaximized={frame.isMaximized}
        findText={findText}
        actions={frame.actions}
        startDrag={
          frame.isMovable
            ? (event) => {
                frame.moves.followPointer(event, moveWindow);
              }
            : undefined
        }
      />
      <p id={`${titleId}-help`} hidden>
        {findText('window.tools.moveHelp')}
      </p>
      <ToolBody {...props} />
      {frame.isMovable && (
        <div
          className="rbs-tool-resize"
          aria-hidden="true"
          onPointerDown={(event) => {
            frame.moves.followPointer(event, resizeWindow);
          }}
        />
      )}
      {shown.open.isAskingToClose && <CloseQuestion {...props} />}
      {frame.docking.isAsking && <MoveQuestion {...props} />}
    </>
  );
}

/** One tool window: floating, docked or a phone sheet. A dialog that takes focus when it opens, closes on Escape and gives focus back. */
export function ToolFrame(props: ToolFrameProps): ReactNode {
  const { store, shown, mode } = props;
  const { tool } = shown.open;
  const titleId = useId();
  const smallest = { width: shown.definition.minWidth, height: shown.definition.minHeight };
  const frame = useToolFrame({
    ...props,
    tool,
    smallest,
    hasUnsavedWork: shown.open.hasUnsavedWork,
  });
  return (
    <section
      ref={frame.setFrame}
      className="rbs-tool-window"
      role="dialog"
      aria-labelledby={titleId}
      aria-modal={mode === 'sheet'}
      aria-describedby={frame.isMovable ? `${titleId}-help` : undefined}
      data-mode={mode}
      data-maximized={frame.isMaximized || undefined}
      data-minimized={props.isMinimized || undefined}
      data-covers-blocks={frame.isMovable && !props.isMinimized ? '' : undefined}
      inert={props.isMinimized}
      data-space
      data-rbs-target={`tool.${tool}`}
      tabIndex={-1}
      hidden={props.isHidden}
      style={frameStyle(props, frame)}
      onKeyDownCapture={frame.hearPlayKey}
      onKeyDown={frame.hearKey}
      onPointerDown={() => {
        store.bringToFront(tool);
      }}
    >
      <FrameInside {...props} frame={frame} titleId={titleId} />
    </section>
  );
}

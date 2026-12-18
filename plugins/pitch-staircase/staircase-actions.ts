import type { PluginApi, ToolAction, ToolProps } from '@rbs/plugin-api';
import { saveStairs } from './stair-blocks';
import type { Staircase } from './use-staircase';
import type { Playing } from './use-stair-player';
import { chordSteps, scaleSteps } from './use-stair-player';

// A play action plays its kind, or stops it when it is the one playing.
function playAction(
  api: PluginApi,
  staircase: Staircase,
  kind: Playing,
  words: string,
): ToolAction {
  const { player, stairs } = staircase;
  const isPlaying = player.playing === kind;
  const steps = kind === 'chord' ? chordSteps(stairs.length) : scaleSteps(stairs.length);
  return {
    name: words,
    label: api.text.find(isPlaying ? 'stop' : words),
    icon: isPlaying ? 'stop' : 'play',
    act: () => {
      if (isPlaying) player.stop();
      else
        player.play(
          kind,
          steps,
          stairs.map((stair) => stair.hz),
        );
    },
  };
}

/** Play up and down: the main action, first. */
export function playScaleAction(api: PluginApi, staircase: Staircase): ToolAction {
  return playAction(api, staircase, 'scale', 'playScale');
}

/** Play chord, Save as action, then Undo, which takes back the last stair added. */
export function otherActions({ api, toolWindow }: ToolProps, staircase: Staircase): ToolAction[] {
  const save: ToolAction = {
    name: 'save',
    label: api.text.find('save'),
    icon: 'blocks',
    act: () => {
      saveStairs(api, staircase.stairs, toolWindow.openedFrom);
      toolWindow.setUnsavedWork(false);
      staircase.setIsMade(true);
    },
  };
  const undo: ToolAction = {
    name: 'undo',
    label: api.text.find('undo'),
    icon: 'undo',
    isDisabled: staircase.addedCount === 0,
    act: () => {
      staircase.takeBack(1);
    },
  };
  return [playAction(api, staircase, 'chord', 'playChord'), save, undo];
}

/** Clear takes back every stair added; it waits until a stair is added. */
export function moreActions(api: PluginApi, staircase: Staircase): ToolAction[] {
  return [
    {
      name: 'clear',
      label: api.text.find('clear'),
      icon: 'trash',
      isDisabled: staircase.addedCount === 0,
      act: () => {
        staircase.takeBack(staircase.addedCount);
      },
    },
  ];
}

import { useState } from 'react';
import { useUnsavedWork } from '@rbs/plugin-api';
import type { PluginApi, ToolWindow } from '@rbs/plugin-api';
import type { MusicTempoService } from '../../music/services';
import type { SoundService } from '../../sound/services';
import { moveEnd } from '../drag-edits';
import { joinWithNext, splitCell, toggleRest } from '../rulers';
import type { Ruler } from '../rulers';
import type { Mode } from './mode-bar';
import { useRulerPreview } from './use-ruler-preview';
import { useRulers } from './use-rulers';
import { useTapping } from './use-tapping';
import type { Tapping } from './use-tapping';

// Split makes 2 parts unless the number box says otherwise.
const FIRST_PARTS = 2;
// A drag or a tap lands on 1/16 notes until another smallest length is picked.
const FIRST_SMALLEST_LENGTH = 16;

function showTapped(rulers: Ruler[], tapping: Tapping | undefined): Ruler[] {
  if (tapping === undefined || tapping.cells.length === 0) return rulers;
  return rulers.map((ruler, index) =>
    index === tapping.ruler ? { ...ruler, cells: tapping.cells } : ruler,
  );
}

type ModeSettings = { mode: Mode; parts: number; smallestLength: number };

function changeFor(settings: ModeSettings, piece: number): (ruler: Ruler) => Ruler {
  const { mode, parts, smallestLength } = settings;
  if (mode === 'join') return (ruler) => joinWithNext(ruler, piece);
  if (mode === 'rest') return (ruler) => toggleRest(ruler, piece);
  if (mode === 'resize') return (ruler) => moveEnd(ruler, piece, 1, smallestLength);
  return (ruler) => splitCell(ruler, piece, parts);
}

// What a click, a drag or a tap does now: the chips and boxes above the rulers.
function useModeSettings() {
  const [mode, setMode] = useState<Mode>('split');
  const [parts, setParts] = useState(FIRST_PARTS);
  const [smallestLength, setSmallestLength] = useState(FIRST_SMALLEST_LENGTH);
  const [tapRuler, setTapRuler] = useState(0);
  return {
    mode,
    setMode,
    parts,
    setParts,
    smallestLength,
    setSmallestLength,
    tapRuler,
    setTapRuler,
  };
}

type Rulers = ReturnType<typeof useRulers>;
type Preview = ReturnType<typeof useRulerPreview>;

// Editing a ruler, by a press, an arrow key or a drag, stops the preview first.
function pieceEdits(rulers: Rulers, preview: Preview, settings: ModeSettings) {
  const edit = (index: number, change: (ruler: Ruler) => Ruler) => {
    preview.stop();
    rulers.editRuler(index, change);
  };
  return {
    edit,
    moveEnd: (index: number, piece: number, steps: number) => {
      if (settings.mode !== 'resize') return;
      edit(index, (ruler) => moveEnd(ruler, piece, steps, settings.smallestLength));
    },
  };
}

// Playing every ruler or one, which stops tapping; the same button stops it.
function playActions(rulers: Rulers, preview: Preview, stopTapping: () => void) {
  const play = (chosen: { index: number; ruler: Ruler }[]) => {
    stopTapping();
    preview.play(chosen);
  };
  return {
    playAll: () => {
      if (preview.isPlaying) preview.stop();
      else play(rulers.rulers.map((ruler, index) => ({ index, ruler })));
    },
    playRuler: (index: number, ruler: Ruler) => {
      if (preview.lit.has(index)) preview.stop();
      else play([{ index, ruler }]);
    },
  };
}

/** The Rhythm Maker's state and actions: the rulers, the mode a click is in, the preview and tapping. */
export function useRhythmMaker(api: PluginApi, toolWindow: ToolWindow) {
  const sound = api.services.get<SoundService>('sound');
  const tempo = api.services.get<MusicTempoService>('music.tempo');
  const rulers = useRulers(api, toolWindow);
  const preview = useRulerPreview(sound, tempo);
  const settings = useModeSettings();
  const edits = pieceEdits(rulers, preview, settings);
  const { mode, smallestLength, tapRuler } = settings;
  const tapping = useTapping({
    sound,
    tempo,
    smallestLength,
    onDone: rulers.keepTapped,
  });
  useUnsavedWork(toolWindow, tapping.tapping !== undefined);
  return {
    rulers,
    preview,
    tapping,
    ...settings,
    ...edits,
    ...playActions(rulers, preview, tapping.cancel),
    // The ruler being tapped shows the rhythm as it grows.
    shownRulers: showTapped(rulers.rulers, tapping.tapping),
    setMode: (next: Mode) => {
      tapping.cancel();
      settings.setMode(next);
    },
    startTapping: () => {
      preview.stop();
      tapping.start(tapRuler);
    },
    pressPiece: (index: number, piece: number) => {
      if (mode !== 'tap') edits.edit(index, changeFor(settings, piece));
      else if (tapping.tapping === undefined) settings.setTapRuler(index);
    },
  };
}

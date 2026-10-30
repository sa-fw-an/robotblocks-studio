import { useState } from 'react';
import type { PluginApi, ToolWindow } from '@rbs/plugin-api';
import type { MusicTempoService } from '../../music/services';
import type { SoundService } from '../../sound/services';
import { joinWithNext, splitByTaps, splitCell, toggleRest } from '../rulers';
import type { Ruler } from '../rulers';
import type { Mode } from './mode-bar';
import { useRulerPreview } from './use-ruler-preview';
import { useRulers } from './use-rulers';
import { useTapping } from './use-tapping';

// Split makes 2 parts unless the number box says otherwise.
const FIRST_PARTS = 2;

function changeFor(mode: Mode, parts: number, piece: number): (ruler: Ruler) => Ruler {
  if (mode === 'join') return (ruler) => joinWithNext(ruler, piece);
  if (mode === 'rest') return (ruler) => toggleRest(ruler, piece);
  return (ruler) => splitCell(ruler, piece, parts);
}

/** The Rhythm Maker's state and actions: the rulers, the mode a click is in, the preview and tapping. */
export function useRhythmMaker(api: PluginApi, toolWindow: ToolWindow) {
  const sound = api.services.get<SoundService>('sound');
  const tempo = api.services.get<MusicTempoService>('music.tempo');
  const rulers = useRulers(api, toolWindow);
  const preview = useRulerPreview(sound, tempo);
  const tapping = useTapping(sound, tempo, (ruler, piece, taps) => {
    rulers.editRuler(ruler, (found) => splitByTaps(found, piece, taps));
  });
  const [mode, setMode] = useState<Mode>('split');
  const [parts, setParts] = useState(FIRST_PARTS);

  const pressPiece = (index: number, ruler: Ruler, piece: number) => {
    preview.stop();
    if (mode !== 'tap') rulers.editRuler(index, changeFor(mode, parts, piece));
    else if (tapping.tapping?.isListening === true) tapping.tap(ruler.drum);
    else tapping.start(ruler, index, piece);
  };
  const playAll = () => {
    if (preview.isPlaying) preview.stop();
    else preview.play(rulers.rulers.map((ruler, index) => ({ index, ruler })));
  };
  const playRuler = (index: number, ruler: Ruler) => {
    if (preview.lit.has(index)) preview.stop();
    else preview.play([{ index, ruler }]);
  };
  return {
    rulers,
    preview,
    tapping,
    mode,
    setMode,
    parts,
    setParts,
    pressPiece,
    playAll,
    playRuler,
  };
}

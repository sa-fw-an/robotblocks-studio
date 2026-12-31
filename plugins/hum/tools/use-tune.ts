import { useState } from 'react';
import { showMade, useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { PlainValue, ToolProps } from '@rbs/plugin-api';
import type { MusicKeyService, MusicTempoService } from '../../music/services';
import type { ToolsService } from '../../tools/services';
import { restoreMade, restoreTune, tuneToSave } from '../tune/saved-tune';
import type { Tune } from '../tune/saved-tune';
import { tuneBlocks } from '../tune/tune-blocks';

/** The tune the tool holds, kept in the project with each change, and the blocks made from it. */
export function useTune({ api, toolWindow }: ToolProps) {
  const tempo = api.services.get<MusicTempoService>('music.tempo');
  const projectTempo = tempo.projectTempo();
  const [tune, setTune] = useState<Tune>(
    () => restoreTune(toolWindow.savedWork, tempo.isTempo) ?? { notes: [], bpm: projectTempo },
  );
  const [made, setMade] = useState<PlainValue>(() => restoreMade(toolWindow.savedWork));
  // The made blocks may be changed or deleted while the tool is open.
  useRedrawOnProjectChange(api);
  const tools = api.services.get<ToolsService>('tools');
  const project = api.program.read();
  const stillMade = tools.stillMade(project, made);

  const change = (changed: Tune) => {
    setTune(changed);
    toolWindow.saveWork(tuneToSave(changed, made));
  };
  const makeBlocks = () => {
    const key = api.services.get<MusicKeyService>('music.key');
    // At the project's tempo the blocks need none of their own, and follow it when it changes.
    const ownTempo = tune.bpm === projectTempo ? undefined : tune.bpm;
    const written = tools.writeAgainStep(project, {
      blocks: tuneBlocks(tune.notes, ownTempo, (semitones) => key.spellInProjectKey(semitones)),
      made: stillMade,
      label: 'hum.steps.makeNotes',
      toolBlock: toolWindow.openedFrom,
    });
    setMade(written.made);
    toolWindow.saveWork(tuneToSave(tune, written.made), written.step);
    showMade(api, written.made);
  };
  return { ...tune, change, makeBlocks, isUpdate: stillMade.length > 0 };
}

/** The tune and what changes it. */
export type TuneTool = ReturnType<typeof useTune>;

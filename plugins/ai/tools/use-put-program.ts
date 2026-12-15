import { useState } from 'react';
import type { PluginApi } from '@rbs/plugin-api';
import type { CodeService, PutWay } from '../../code/services';

/** The Replace or Add question, waiting for the learner. Undefined is Cancel. */
export type PutAsk = { answer: (way: PutWay | undefined) => void };

/** Puts a program the AI made in the project, then presses Play. A project with blocks first asks
 * whether to replace them or add the program beside them, as opening a file does. */
export function usePutProgram(api: PluginApi) {
  const [question, setQuestion] = useState<PutAsk>();
  const [said, setSaid] = useState<string>();

  const putAndPlay = (code: string, way: PutWay, onPut: () => void) => {
    const problem = api.services.get<CodeService>('code').put(code, way);
    if (problem !== undefined) {
      setSaid(problem);
      return;
    }
    onPut();
    void api.tools.play().then((isPlaying) => {
      setSaid(api.text.find(isPlaying ? 'debug.playing' : 'debug.notPlaying'));
    });
  };

  /** Puts the program in, after asking when the project has blocks; `onPut` runs once it is in. */
  const start = (code: string, onPut: () => void) => {
    setSaid(undefined);
    if (api.program.read().stacks.length === 0) {
      putAndPlay(code, 'replace', onPut);
      return;
    }
    setQuestion({
      answer: (way) => {
        setQuestion(undefined);
        if (way !== undefined) putAndPlay(code, way, onPut);
      },
    });
  };

  const forget = () => {
    setSaid(undefined);
  };
  return { question, said, start, forget };
}

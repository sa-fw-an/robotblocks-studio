import { useState } from 'react';
import { isUntouchedProject } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { CodeService, PutWay } from '../../code/services';

/** Puts a program the AI made in the project, in one edit step, then presses Play, and keeps the words
 * that say how it went. A project with blocks asks first whether to replace them or add beside them. */
export function usePutProgram(api: PluginApi) {
  const [said, setSaid] = useState<string>();

  /** Puts the program in the way chosen; `onPut` runs once it is in. */
  const put = (code: string, way: PutWay, onPut: () => void) => {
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

  /** True when the project has blocks the user made, so putting a program in asks where it goes. */
  const asksWhere = () => {
    const project = api.program.read();
    return project.stacks.length > 0 && !isUntouchedProject(project);
  };

  const forget = () => {
    setSaid(undefined);
  };
  return { said, put, asksWhere, forget };
}

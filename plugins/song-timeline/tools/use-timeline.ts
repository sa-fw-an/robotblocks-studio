import { useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { BlockId, PluginApi, Project, ToolProps, ToolWindow } from '@rbs/plugin-api';
import { useState } from 'react';
import { endOfSong, layOutRows } from '../layout';
import type { Span } from '../layout';
import { colorParts } from '../part-colors';
import { readRows } from '../read-rows';
import type { Row } from '../read-rows';
import type { RowEdit } from '../row-edits';
import { readDefinitions } from '../song-blocks';
import type { SongTimes } from '../song-times';
import { useSongTimes } from './use-song-times';

/** A line about what just happened, for the status line. */
export type Notice = { words: string; isProblem?: boolean };

/** Makes an edit from the project and its rows as they are when it is made. Undefined makes none. */
type MakeEdit = (project: Project, rows: readonly Row[]) => RowEdit | undefined;

/** The open tool: the song as it is now, what is chosen in it, and the way to change it. */
export type Timeline = {
  api: PluginApi;
  toolWindow: ToolWindow;
  project: Project;
  // Undefined until the song has been read for the first time.
  times: SongTimes | undefined;
  rows: readonly Row[];
  spans: readonly (readonly Span[])[];
  // Where the song ends, in seconds.
  end: number;
  colors: ReadonlyMap<string, string>;
  // A block of the chosen box, or the Start of a chosen row without boxes.
  chosen: BlockId | undefined;
  choose: (id: BlockId | undefined) => void;
  notice: Notice | undefined;
  tell: (notice: Notice | undefined) => void;
  edit: (makeEdit: MakeEdit) => void;
};

function rowsNow(api: PluginApi, times: SongTimes | undefined): Row[] {
  if (times === undefined) return [];
  return readRows({ project: api.program.read(), definitions: readDefinitions(api.blocks), times });
}

/** Everything the tool's parts share. */
export function useTimeline({ api, toolWindow }: ToolProps): Timeline {
  useRedrawOnProjectChange(api);
  const times = useSongTimes(api);
  const [chosen, setChosen] = useState<BlockId>();
  const [notice, tell] = useState<Notice>();
  const project = api.program.read();
  const rows = rowsNow(api, times);
  const spans = layOutRows(rows, times?.bars ?? []);
  const choose = (id: BlockId | undefined) => {
    setChosen(id);
    tell(undefined);
  };
  // In a Live room the song may have changed since it was drawn, so an edit starts from the project as it is now.
  const edit = (makeEdit: MakeEdit) => {
    const made = makeEdit(api.program.read(), rowsNow(api, times));
    if (made === undefined) return;
    api.program.apply(made.step);
    setChosen(made.chosen);
  };
  const song = { project, times, rows, spans, end: endOfSong(spans), colors: colorParts(project) };
  return { api, toolWindow, ...song, chosen, choose, notice, tell, edit };
}

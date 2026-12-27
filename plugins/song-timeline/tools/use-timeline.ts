import { useRedrawOnProjectChange } from '@rbs/plugin-api';
import type { BlockId, PluginApi, Project, ToolProps, ToolWindow } from '@rbs/plugin-api';
import { useRef, useState } from 'react';
import type { RefObject } from 'react';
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
  // The focus goes to the chosen box, or to the one button there is, once the next drawing is done.
  focusNext: RefObject<boolean>;
};

function rowsNow(api: PluginApi, times: SongTimes | undefined): Row[] {
  if (times === undefined) return [];
  return readRows({ project: api.program.read(), definitions: readDefinitions(api.blocks), times });
}

/** Everything the tool's parts share. */
export function useTimeline({ api, toolWindow }: ToolProps): Timeline {
  useRedrawOnProjectChange(api);
  const times = useSongTimes(api);
  const focusNext = useRef(false);
  // The newest first. Undo may take the newest away, and then the one before it is chosen again.
  const [chosenIds, setChosenIds] = useState<readonly BlockId[]>([]);
  const [told, setTold] = useState<{ notice: Notice; project: Project }>();
  const project = api.program.read();
  const chosen = chosenIds.find((id) => project.blocks[id] !== undefined);
  // What was told is about the project of that moment, so an undo or somebody else's edit ends it.
  const notice = told?.project === project ? told.notice : undefined;
  const tell = (words: Notice | undefined) => {
    setTold(words && { notice: words, project: api.program.read() });
  };
  const rows = rowsNow(api, times);
  const spans = layOutRows(rows, times?.bars ?? []);
  const choose = (id: BlockId | undefined) => {
    setChosenIds(id === undefined ? [] : [id]);
    tell(undefined);
  };
  // In a Live room the song may have changed since it was drawn, so an edit starts from the project as it is now.
  const edit = (makeEdit: MakeEdit) => {
    const made = makeEdit(api.program.read(), rowsNow(api, times));
    if (made === undefined) return;
    api.program.apply(made.step);
    const after = api.program.read();
    setTold((last) => last && { ...last, project: after });
    const { chosen: next } = made;
    if (next !== undefined) setChosenIds((ids) => [next, ...ids]);
  };
  const song = { project, times, rows, spans, end: endOfSong(spans), colors: colorParts(project) };
  return { api, toolWindow, ...song, chosen, choose, notice, tell, edit, focusNext };
}

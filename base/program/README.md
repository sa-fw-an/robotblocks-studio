# Program (`@rbs/program`)

Holds the project as plain data and changes it only with edit steps. Opens and saves project files.

It may import only the layers below it: the Plugin API and the Kernel.

## What it does

- Applies an edit step all or nothing, and keeps the undo history.
- Opens a project file: read it, run each plugin's upgrade steps, then repair what it safely can.
- Checks a project file the same way without opening it (`check`), for `api.files.readFile`.
- Keeps a block whose plugin is off as a placeholder, so no work is lost.
- Pastes and merges blocks from another project.
- Writes the project back to a file.

## Main files

| File | What it does |
|---|---|
| `program.ts` | the project, edit steps, undo and redo |
| `apply-step.ts` | applies one edit step to a copy, keeps it only if every rule holds |
| `open-project-file.ts` | read, upgrade, repair |
| `read-project-file.ts`, `write-project-file.ts` | the file format |
| `run-upgrades.ts` | each plugin upgrades its own saved data |
| `repair-*.ts` | fixes broken links, slots, loose blocks and blocks nested too deep in a file |
| `placeholders.ts` | blocks whose plugin is off or unknown |
| `paste-fragment.ts`, `merge-project.ts` | adding blocks from somewhere else |
| `block-limit.ts` | the most blocks a project may hold, checked on open, paste and each edit step |

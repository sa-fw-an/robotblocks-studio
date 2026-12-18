import type { ReactNode } from 'react';
import { Icon } from './icons';

/** One choice of a dropdown: the value it stands for, its words, and an optional line and heading. */
export type DropdownOption = {
  value: string;
  label: string;
  // One short line under the words, like what a choice does.
  description?: string;
  // Choices that follow each other with the same group show under one heading.
  group?: string;
};

type GroupRun = { group: string | undefined; first: number; options: DropdownOption[] };

function groupRuns(options: readonly DropdownOption[]): GroupRun[] {
  const runs: GroupRun[] = [];
  options.forEach((option, index) => {
    const last = runs.at(-1);
    if (last !== undefined && last.group === option.group) last.options.push(option);
    else runs.push({ group: option.group, first: index, options: [option] });
  });
  return runs;
}

/** The id of the option at `index`, so the list can name its highlighted option. */
export function optionId(listId: string, index: number): string {
  return `${listId}-${String(index)}`;
}

type RowsProps = {
  listId: string;
  value: string;
  activeIndex: number;
  setActiveIndex: (index: number) => void;
  choose: (value: string) => void;
};

type OptionRowProps = RowsProps & { option: DropdownOption; index: number };

function OptionRow({ option, index, ...rows }: OptionRowProps): ReactNode {
  const isChosen = option.value === rows.value;
  return (
    <div
      id={optionId(rows.listId, index)}
      role="option"
      aria-selected={isChosen}
      className={
        index === rows.activeIndex ? 'rbs-dropdown-option is-active' : 'rbs-dropdown-option'
      }
      onPointerMove={() => {
        rows.setActiveIndex(index);
      }}
      onClick={() => {
        rows.choose(option.value);
      }}
    >
      <span className="rbs-dropdown-words">
        <span>{option.label}</span>
        {option.description !== undefined && (
          <span className="rbs-dropdown-description">{option.description}</span>
        )}
      </span>
      {isChosen && <Icon name="check" />}
    </div>
  );
}

function OptionGroup({ run, ...rows }: RowsProps & { run: GroupRun }): ReactNode {
  const optionRows = run.options.map((option, place) => (
    <OptionRow key={option.value} option={option} index={run.first + place} {...rows} />
  ));
  if (run.group === undefined) return optionRows;
  const headingId = `${rows.listId}-heading-${String(run.first)}`;
  return (
    <div role="group" aria-labelledby={headingId}>
      <div id={headingId} role="presentation" className="rbs-dropdown-heading">
        {run.group}
      </div>
      {optionRows}
    </div>
  );
}

/** The rows of an open dropdown list, under their group headings when they have them. */
export function DropdownOptions({
  options,
  ...rows
}: RowsProps & { options: readonly DropdownOption[] }) {
  return groupRuns(options).map((run) => <OptionGroup key={run.first} run={run} {...rows} />);
}

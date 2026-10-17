import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const MAX_COMMENT_LINES = 2; // 13 §4.1 rule 3
const FULL_LINE_COMMENT = /^(\/\/|\/\*|\*(\s|\/|$))/;
const BANNER = /^(\/\/|\/?\*)\s*[=\-*#~]{4,}/;
const COMMENTED_OUT_CODE = /^\/\/\s*(import |export |const |let |return |if \(|for \(|\}|.*;$)/;
const TODO_WORD = /\b(TODO|FIXME)\b/;
const ISSUE_LINK = /github\.com\/\S+\/issues\/\d+/;

type Problem = { line: number; message: string };

function checkCommentLine(text: string): string | undefined {
  if (BANNER.test(text)) return 'banner comments are not allowed';
  if (COMMENTED_OUT_CODE.test(text)) return 'commented-out code: delete it, git remembers';
  if (TODO_WORD.test(text) && !ISSUE_LINK.test(text)) return 'a TODO needs an issue link';
  return undefined;
}

export function findCommentProblems(fileText: string): Problem[] {
  const problems: Problem[] = [];
  let commentLinesInARow = 0;

  fileText.split('\n').forEach((rawLine, index) => {
    const text = rawLine.trim();
    const isComment = FULL_LINE_COMMENT.test(text);
    commentLinesInARow = isComment ? commentLinesInARow + 1 : 0;

    if (commentLinesInARow === MAX_COMMENT_LINES + 1) {
      problems.push({ line: index + 1, message: 'a comment is longer than 2 lines' });
    }
    if (!isComment) return;
    const message = checkCommentLine(text);
    if (message !== undefined) problems.push({ line: index + 1, message });
  });

  return problems;
}

function listCodeFiles(): string[] {
  const output = execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', '*.ts', '*.tsx', '*.js'],
    { encoding: 'utf8' },
  );
  return output.split('\n').filter((path) => path !== '' && !path.startsWith('scripts/fixtures/'));
}

function checkAllFiles(): void {
  for (const path of listCodeFiles()) {
    for (const problem of findCommentProblems(readFileSync(path, 'utf8'))) {
      process.stderr.write(`${path}:${problem.line}  ${problem.message}\n`);
      process.exitCode = 1;
    }
  }
}

if (import.meta.main) checkAllFiles();

# Handbook

How to change RobotBlocks Studio. Each page is one task. Read the one you need.

## Start here

| Page | Read it when |
|---|---|
| [project-layout.md](project-layout.md) | You are new. Where things are, and how the parts talk. |
| [words.md](words.md) | You meet a word like *mouth*, *thread* or *service* and want its exact meaning. |
| [code-style.md](code-style.md) | Before every commit. What good code looks like here. |

## I want to…

| I want to… | Read |
|---|---|
| add a new feature | [add-a-plugin.md](add-a-plugin.md) |
| add a block to a plugin | [add-a-block.md](add-a-block.md) |
| use another plugin's work, or tell others something happened | [use-another-plugin.md](use-another-plugin.md) |
| change a window, panel, picker or colour | [change-the-ui.md](change-the-ui.md) |
| change the base (`base/`) | [change-the-base.md](change-the-base.md) |
| open a new file type, or save to one | [import-export.md](import-export.md) |
| make a plugin that uses the local server | [server-backed-plugins.md](server-backed-plugins.md) |
| run a server that people on the internet can use | [run-a-public-server.md](run-a-public-server.md) |
| write or run tests | [testing.md](testing.md) |
| ship a new version | [release.md](release.md) |
| understand CI, branch rules or how the app goes online | [ci-and-deploy.md](ci-and-deploy.md) |
| take over the project, or hand it to someone | [hand-over.md](hand-over.md) |
| write a plugin's README | [plugin-readme-template.md](plugin-readme-template.md) |

## The rules

The rules every change follows are in [AGENTS.md](../AGENTS.md). Each area has a few more:

- [base/AGENTS.md](../base/AGENTS.md)
- [plugins/AGENTS.md](../plugins/AGENTS.md)
- [apps/studio/AGENTS.md](../apps/studio/AGENTS.md)

A check in `pnpm lint` makes sure every link in these pages points to a real file.

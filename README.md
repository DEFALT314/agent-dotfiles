<div align="center">

# agent-dotfiles

My agent skills in one text file, installed with one command. The same small
set in Claude Code, GitHub Copilot, Codex, Cursor and Gemini CLI.

[![CI](https://github.com/DEFALT314/agent-dotfiles/actions/workflows/ci.yml/badge.svg)](https://github.com/DEFALT314/agent-dotfiles/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-b4befe)](LICENSE)
![Windows, macOS and Linux](https://img.shields.io/badge/Windows%20%7C%20macOS%20%7C%20Linux-89b4fa)

![The installer lists what is not on the list and asks before it clears it out](docs/demo.png)

</div>

## Installation

```
npx -y github:DEFALT314/agent-dotfiles
```

The same line works in PowerShell, on macOS and on Linux. It needs
[Node.js](https://nodejs.org) 22.20 or newer and Git. Run it again to update.

## The list

Every skill is here because it solves one problem.

| Problem                                         | Skill                                    | From                                                                  |
| ----------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------- |
| You don't understand a piece of code            | `/teach`, `/how`, `/why`                 | [pstack](https://github.com/backnotprop/pstack)                       |
| You are about to build something bigger         | `/grill-with-docs`                       | [mattpocock/skills](https://github.com/mattpocock/skills)             |
| The answer is in someone else's head            | `/to-questionnaire`                      | [mattpocock/skills](https://github.com/mattpocock/skills)             |
| You are out of context or switching agents      | `/handoff`                               | [mattpocock/skills](https://github.com/mattpocock/skills)             |
| A bug is strange or keeps coming back           | `diagnosing-bugs`                        | [mattpocock/skills](https://github.com/mattpocock/skills)             |
| Something has to be checked in a real browser   | `playwright-cli`                         | [playwright-cli](https://github.com/microsoft/playwright-cli)         |
| A screen looks AI-generated                     | `/unslop`                                | [unslop](https://github.com/heydamir/unslop)                          |
| A text sounds AI-generated (English only)       | `/humanizer`                             | [humanizer](https://github.com/blader/humanizer)                      |
| The agent writes more code than you asked for   | a set of rules, always on                | [ponytail](https://github.com/DietrichGebert/ponytail)                |
| The UI is full of labels nobody needs           | one sentence, always on                  | [daily.dev](https://daily.dev/blog/how-to-make-website-not-look-ai-generated/) |

Skills with a `/` run only when you type them. The whole set adds about 700
tokens to a session.

**Why so few?** More skills don't make an agent better. In
[a test of 18 design skills on 1,100 pages](https://daily.dev/blog/how-to-make-website-not-look-ai-generated/),
11 of them did worse on Claude Opus 5.5 than the one sentence above.

## Make it yours

Fork the repository, edit [`skills.txt`](skills.txt) and run
`npx -y github:YOU/agent-dotfiles`. Nothing else needs to change.

```
# A bug is strange or keeps coming back
mattpocock/skills    diagnosing-bugs /handoff
```

| In `skills.txt` | Meaning                                                         |
| --------------- | --------------------------------------------------------------- |
| `name`          | The agent uses the skill when it fits                           |
| `/name`         | Only when you type it, so it costs no tokens until then         |
| `! rule`        | Always on: a sentence, or the URL of a Markdown file            |
| `# text`        | A comment                                                       |

## What the installer does

1. Downloads the whole list to a temporary folder. If one skill is missing, it
   stops there and nothing changes.
2. Shows the skills, Claude rules, Copilot instructions and plugins that are
   not on the list, and asks what to do. **No** leaves them alone. **Yes** moves the files
   to `~/skills-backup-<date>` and uninstalls the plugins. `--clean` answers
   yes for you.
3. Copies the skills to `~/.claude/skills`, `~/.copilot/skills` and
   `~/.agents/skills`, the folder most other agents read.
4. Writes the always-on rules to `~/.claude/rules/always-on.md` and to a marked
   block in `~/.copilot/copilot-instructions.md`.

It never touches project folders, `CLAUDE.md`, hooks, MCP servers or skills
synced from a claude.ai account.

## Limitations

- **Always-on rules** reach Claude Code and Copilot only.
- **No pinned versions.** You get the latest version of every skill.
- **Plugins added inside VS Code** have to be removed there: open Extensions
  and search for `@agentPlugins`.

This is one list and a small script, not a package manager. If you need
versions, profiles or a GUI, choose from
[these managers](https://github.com/zhuyansen/awesome-agent-skills-managers).

## License

[MIT](LICENSE). The skills are downloaded from their authors' repositories and
keep their own licenses.

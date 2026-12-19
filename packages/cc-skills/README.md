# dsh-cc-skills

> [!IMPORTANT]
> **DSH requirement: `0.3.0-rc.2` through `0.3.x` (`>=0.3.0-rc.2 <0.4.0-0`).**
> DSH 0.1.x and 0.2.x are no longer supported. The exact RC2 pin is gone since `0.9.1`.

Load Claude Code's `.claude/` skills, commands and rules into DSH.

Fork of [dsh-claude-compat](https://github.com/biedongbin/dsh-claude-compat) (MIT, © biedongbin),
extended with **global user-level discovery** (`~/.claude`) alongside the original
project-level scan.

## What it does

- **Skills**: every `.claude/skills/**/SKILL.md` on the session's project chain —
  from the cwd up to the git root, home excluded — plus `~/.claude/skills/**`.
- **Commands**: `.claude/commands/*.md` → user-invocable skills (`/name`).
- **Rules**: `.claude/rules/**` and `~/.claude/rules/**` are injected once per
  session as a user-role `<system-reminder>` (Claude Code `prependUserContext`
  envelope), under a `# claudeRules` heading.

Skills stop at the git root; **rules walk the whole ancestor chain to the
filesystem root, root-first**. That asymmetry is Claude Code's own (its
`getProjectDirsUpToHome` vs. the memory/rules walk) and is copied deliberately
rather than unified.

Entries merge in Claude Code's order — the user dir first, then project roots
near → far — and **same-named entries are not deduplicated**: DSH breaks a tie by
rank, so the adapter assigns ranks by POSITION in that list (`skillRank` sets the
base).

## Install

The version is pinned deliberately: pnpm 11 withholds releases younger than 24 h, so a bare package name silently installs an older one and still reports success. See [why the version is pinned](../../README.md#为什么要带版本号).

<!-- versions:begin -->
```sh
dsh plugin --profile <name> add dsh-cc-skills@0.9.1
```
<!-- versions:end -->

## Config

| Key | Default | Meaning |
| --- | --- | --- |
| `enableSkills` | `true` | Surface skills/commands |
| `enableRules` | `true` | Inject rules |
| `enableGlobal` | `true` | Also scan `~/.claude` |
| `globalClaudeDir` | `<home>/.claude` | Global Claude dir override |
| `skillRank` | `150` | Base rank; ranks are assigned by POSITION in Claude Code's merge order |
| `rulesMaxBytes` | `65536` | Rules injection size cap |

## License

MIT — original work © biedongbin (dsh-claude-compat), extensions © dsh-cc ecosystem.

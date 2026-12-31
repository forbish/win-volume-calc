# Issue tracker

Use [GitHub Issues](https://github.com/forbish/win-volume-calc/issues) for bugs and feature requests. Record acceptance criteria, blockers and verification on the issue. Link the corresponding pull request.

**PRs as a request surface: no.**

## Local setup

Before using `.scratch/` in each clone, locate the shared local exclude file with
`git rev-parse --path-format=absolute --git-path info/exclude`. Add
`/.scratch/` on its own line once, preserving existing entries. Linked
worktrees share this file. If you keep a personal handover or review folder
at the root, add `/HANDOVER.md` or `/review/` before creating it.

Run `git ls-files -- ':(icase,literal).scratch'` and
`git check-ignore -v .scratch/probe`. Stop if the first lists files or the
second does not confirm the local exclusion. Check any personal paths the
same way.

Keep local experiments, lab output and unpublished notes in `.scratch/`. Never upload that directory.

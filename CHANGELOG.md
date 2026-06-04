# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres
to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-06-04

### Added
- `SessionStart` hook that re-injects `.claude/HANDOFF.md` as context on startup,
  resume, clear, and after compaction.
- `SessionEnd` hook (safety net) that distills the transcript into `HANDOFF.md` in
  the background via a cheap headless `claude -p --bare` call (Haiku by default).
- `/handoff` command: the live model writes a high-quality `HANDOFF.md` from full
  session context.
- `handoff` skill: proactively keeps the handoff current when a session is wrapping up.
- Human-readable `HANDOFF.md` format with an explicit **dead-ends** section.
- Git-aware capture: branch, recent commits, and uncommitted files.
- Cross-platform, zero-dependency Node.js hook scripts (Windows / macOS / Linux).
- `CLAUDE_HANDOFF_AUTO=0` to disable the automatic safety net; `CLAUDE_HANDOFF_MODEL`
  to override the distiller model.

[0.1.0]: https://github.com/andresleecom/claude-handoff/releases/tag/v0.1.0

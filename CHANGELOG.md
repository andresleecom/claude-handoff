# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres
to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.2] - 2026-06-05

### Fixed
- Removed redundant `hooks` / `commands` / `skills` fields from `plugin.json` to
  avoid a "Duplicate hooks file" load error — the standard `hooks/hooks.json`,
  `commands/`, and `skills/` locations are loaded automatically.

## [0.1.1] - 2026-06-04

### Security
- Validate `CLAUDE_HANDOFF_MODEL` against a strict whitelist before it reaches the
  spawned `claude` call, closing a command-injection vector (the prompt already
  travels via stdin).
- Redact high-confidence secret patterns (cloud/API keys, JWTs, PEM private keys,
  bearer tokens, URL credentials) from the digest and git block before the model
  call, the handoff file, and any re-injection.
- Normalize the project directory with `path.resolve()` to prevent traversal via
  `CLAUDE_PROJECT_DIR`.
- Frame re-injected handoff content as reference data, not instructions
  (second-order prompt-injection hardening).
- Added `SECURITY.md` documenting the threat model and mitigations.

### Added
- Timeout on the background distiller's `claude -p` call and bounded transcript
  reads (tail-only for very large files) to avoid hangs and OOM.
- Failure logging for the background distiller and `.gitignore` updates.

### Changed
- Repository content (README, command, skill, template, prompts) translated to
  English.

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

[0.1.2]: https://github.com/andresleecom/claude-handoff/releases/tag/v0.1.2
[0.1.1]: https://github.com/andresleecom/claude-handoff/releases/tag/v0.1.1
[0.1.0]: https://github.com/andresleecom/claude-handoff/releases/tag/v0.1.0

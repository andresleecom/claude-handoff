---
description: Distill the current session (decisions, dead ends, next steps) into .claude/HANDOFF.md so it can be resumed without amnesia.
---

Create or update the handoff for this session so the next session (you or someone else) can resume without losing context.

## Steps

1. **Gather git state** (if this is a repository). Run:
   - `git branch --show-current`
   - `git log -5 --oneline`
   - `git status --porcelain`

   If it is not a git repository, skip this part without error.

2. **Write `.claude/HANDOFF.md`** (overwriting the previous one, but merging in any still-useful prior information rather than dropping it) using EXACTLY this template. Be concise and specific; omit a section only if there is genuinely nothing to put there:

   ```markdown
   # 🤝 Handoff — <project name>
   _Last updated: <current date and time> · Branch: <branch>_

   ## 📝 Summary
   <2-4 sentences: what we were working on and the overall state>

   ## ✅ Decisions made
   - <decision> — <why>

   ## ⛔ Dead ends (do not repeat)
   - <what was tried> → <why it failed or was abandoned>

   ## 🔜 Next steps
   - [ ] <concrete action>

   ## 📂 Relevant files
   - `path` — <what changed / why it matters>

   ## 🌳 Git state
   - Branch: <branch>
   - Recent commits: <list>
   - Uncommitted: <files>

   ## ▶️ How to resume
   <commands to start, environment context, what to read first>
   ```

3. **Prioritize the dead ends.** This is the most valuable section of the handoff: document what was tried and why it did not work, so the next session does not repeat the same work.

4. **Keep it private**: if `.claude/HANDOFF.md` is not in `.gitignore`, add it (these are personal notes and should not be committed by default).

## Rules
- Do not include any signature, attribution, or mention of the tool that generated the file.
- Never write real credentials, API keys, passwords, or tokens into the file — use a placeholder like `[REDACTED]`.
- Keep the handoff short and actionable: it is a starting point, not a transcript.

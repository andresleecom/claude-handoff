#!/usr/bin/env node
// Detached background worker: read the transcript, distill it into HANDOFF.md
// via a cheap headless `claude -p --bare` call. Runs only as the safety net.
// Everything is best-effort and silent (it has no terminal).
import {
  existsSync,
  statSync,
  openSync,
  readSync,
  closeSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  appendFileSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { gitInfo, ensureGitignore, redactSecrets } from './lib.mjs';

const DEFAULT_MODEL = 'claude-haiku-4-5-20251001';
// Strict whitelist for the only non-constant value that reaches the child
// process argv. This is the security boundary that keeps the spawn call
// injection-proof even with shell:true (see the spawnSync comment below).
const MODEL_RE = /^[A-Za-z0-9._-]+$/;
const MODEL = MODEL_RE.test(process.env.CLAUDE_HANDOFF_MODEL || '')
  ? process.env.CLAUDE_HANDOFF_MODEL
  : DEFAULT_MODEL;

const MAX_DIGEST = 8 * 1024 * 1024; // keep the prompt well under the 10MB stdin cap
const MAX_TRANSCRIPT = 64 * 1024 * 1024; // never load more than this into memory
const SPAWN_TIMEOUT = 120 * 1000; // kill a hung `claude -p` after 2 minutes

const SYSTEM = `You are a Claude Code session analyst. From the session log you receive, produce the contents of a HANDOFF.md file so the next session can resume without amnesia. Write it in the same language the session was primarily conducted in (default to English). Keep it concise and 100% human-readable.

Use EXACTLY these sections, in this order, omitting one only if there is genuinely nothing to put there:

# 🤝 Handoff — <project>
_Last updated: <date and time> · Branch: <branch>_

## 📝 Summary
(2-4 sentences: what was being worked on and the overall state)

## ✅ Decisions made
- <decision> — <why>

## ⛔ Dead ends (do not repeat)
- <what was tried> → <why it failed or was abandoned>

## 🔜 Next steps
- [ ] <concrete action>

## 📂 Relevant files
- \`path\` — <what changed / why it matters>

## 🌳 Git state
(use the git block you are given, copy it as-is)

## ▶️ How to resume
<commands to start, environment context, what to read first>

Rules:
- Prioritize and detail the dead ends: they are the most valuable part for avoiding repeated work.
- Be specific and brief; no filler.
- Return ONLY the HANDOFF markdown, with no extra text or explanation.
- Never include real credentials, API keys, passwords, or tokens; use a placeholder like [REDACTED] instead.
- Do not include any signature, attribution, or mention of the tool that generated it.`;

function debugLog(message) {
  try {
    const dir = process.env.CLAUDE_PLUGIN_DATA || tmpdir();
    appendFileSync(join(dir, 'claude-handoff-debug.log'), `[${new Date().toISOString()}] ${message}\n`);
  } catch {
    /* noop */
  }
}

// Read the whole transcript, but only the tail of pathologically large files,
// to bound memory in this background process.
function readTranscript(path) {
  const size = statSync(path).size;
  if (size <= MAX_TRANSCRIPT) return readFileSync(path, 'utf8');
  const fd = openSync(path, 'r');
  try {
    const buf = Buffer.alloc(MAX_TRANSCRIPT);
    const bytes = readSync(fd, buf, 0, MAX_TRANSCRIPT, size - MAX_TRANSCRIPT);
    return buf.toString('utf8', 0, bytes);
  } finally {
    closeSync(fd);
  }
}

function buildDigest(transcriptPath) {
  const lines = readTranscript(transcriptPath).split(/\r?\n/);
  const out = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    const msg = event.message;
    if (!msg || !msg.role) continue;
    const role = msg.role.toUpperCase();
    const content = msg.content;
    if (typeof content === 'string') {
      if (content.trim()) out.push(`${role}: ${content}`);
    } else if (Array.isArray(content)) {
      for (const block of content) {
        if (block.type === 'text' && block.text) {
          out.push(`${role}: ${block.text}`);
        } else if (block.type === 'tool_use' && block.name) {
          out.push(`${role} [tool: ${block.name}]`);
        }
        // intentionally skip tool_result / thinking / large outputs:
        // keeps the call cheap AND avoids ingesting API responses/file dumps
      }
    }
  }
  let digest = out.join('\n');
  if (digest.length > MAX_DIGEST) digest = digest.slice(-MAX_DIGEST); // keep most recent
  return redactSecrets(digest);
}

function gitMarkdown(info) {
  if (!info) return '_Not a git repository._';
  const parts = [`- Branch: \`${info.branch}\``];
  if (info.commits) parts.push(`- Recent commits:\n\`\`\`\n${info.commits}\n\`\`\``);
  parts.push(info.dirty ? `- Uncommitted:\n\`\`\`\n${info.dirty}\n\`\`\`` : '- Uncommitted: (clean tree)');
  return parts.join('\n');
}

try {
  const transcript = process.env.HANDOFF_TRANSCRIPT;
  const proj = process.env.HANDOFF_PROJECT || process.cwd();
  if (!transcript || !existsSync(transcript)) process.exit(0);

  const digest = buildDigest(transcript);
  if (!digest.trim()) process.exit(0);

  const gitBlock = redactSecrets(gitMarkdown(gitInfo(proj)));

  // Everything goes through stdin to avoid shell-escaping a large prompt.
  const prompt =
    `${SYSTEM}\n\n====\n\n` +
    `Git status block (for the "Git state" section):\n${gitBlock}\n\n` +
    `Session log:\n${digest}`;

  const res = spawnSync('claude', ['-p', '--bare', '--model', MODEL], {
    input: prompt,
    encoding: 'utf8',
    // shell:true lets Windows resolve the `claude.cmd`/`.exe` shim on PATH.
    // It is safe here: the prompt travels via stdin (never parsed by the shell)
    // and the only non-constant argv entry, MODEL, is whitelisted by MODEL_RE.
    shell: true,
    maxBuffer: 64 * 1024 * 1024,
    timeout: SPAWN_TIMEOUT,
  });

  // Only trust stdout on a clean exit. On failure (e.g. "Not logged in",
  // timeout) claude may print to stdout — never write that as the handoff.
  if (res.error || res.status !== 0) {
    debugLog(`distill: claude exit status=${res.status} error=${res.error ? String(res.error) : 'none'}`);
    process.exit(0);
  }

  const md = (res.stdout || '').trim();
  if (!md) process.exit(0);

  const file = join(proj, '.claude', 'HANDOFF.md');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${md}\n`, 'utf8');
  if (!ensureGitignore(proj)) debugLog('distill: could not update .gitignore (handoff may be unignored)');
  process.exit(0);
} catch (err) {
  debugLog(`distill: ${err && err.message ? err.message : 'unknown error'}`);
  process.exit(0);
}

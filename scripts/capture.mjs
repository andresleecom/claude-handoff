#!/usr/bin/env node
// SessionEnd hook: safety net. If no fresh handoff exists, distill one from the
// transcript in the BACKGROUND so closing the session is never blocked.
// Fail-safe: any error -> exit 0.
import { existsSync, statSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readStdin, projectDir, handoffPath } from './lib.mjs';

const FRESH_MS = 2 * 60 * 1000; // a handoff written < 2 min ago is "fresh" (likely /handoff)

function claudeAvailable() {
  try {
    execFileSync(process.platform === 'win32' ? 'where' : 'which', ['claude'], {
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
}

try {
  // Anti-recursion (the headless distiller sets NESTED) and explicit opt-out.
  if (process.env.CLAUDE_HANDOFF_NESTED === '1' || process.env.CLAUDE_HANDOFF_AUTO === '0') {
    process.exit(0);
  }

  const input = await readStdin();
  const transcript = input.transcript_path || '';
  const proj = projectDir(input);
  const file = handoffPath(input);

  // Don't clobber a handoff just written by /handoff in this session.
  if (existsSync(file)) {
    try {
      if (Date.now() - statSync(file).mtimeMs < FRESH_MS) process.exit(0);
    } catch {
      /* fall through and try to distill */
    }
  }

  if (!transcript || !existsSync(transcript)) process.exit(0);
  if (!claudeAvailable()) process.exit(0);

  const here = dirname(fileURLToPath(import.meta.url));
  const distill = join(here, 'distill.mjs');

  const child = spawn(process.execPath, [distill], {
    detached: true,
    stdio: 'ignore',
    env: {
      ...process.env,
      CLAUDE_HANDOFF_NESTED: '1',
      HANDOFF_TRANSCRIPT: transcript,
      HANDOFF_PROJECT: proj,
    },
  });
  child.unref();
  process.exit(0);
} catch {
  process.exit(0);
}

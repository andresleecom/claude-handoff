// Shared helpers for claude-handoff hooks. Zero dependencies (Node stdlib only).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

/** Read the hook event JSON from stdin. Never throws: returns {} on any problem. */
export function readStdin() {
  return new Promise((resolve) => {
    if (process.stdin.isTTY) return resolve({});
    let data = '';
    process.stdin.setEncoding('utf8');
    const timer = setTimeout(() => resolve(safeParse(data)), 2500);
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', () => {
      clearTimeout(timer);
      resolve(safeParse(data));
    });
    process.stdin.on('error', () => {
      clearTimeout(timer);
      resolve(safeParse(data));
    });
  });
}

function safeParse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

/** Resolve the user's project directory. */
export function projectDir(input = {}) {
  return process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
}

/** Absolute path to the project's handoff file. */
export function handoffPath(input = {}) {
  return join(projectDir(input), '.claude', 'HANDOFF.md');
}

/**
 * Collect git context for a directory. Returns null if it is not a git repo.
 * Tolerant of missing git / non-repos — never throws.
 */
export function gitInfo(cwd) {
  const run = (args) => {
    try {
      return execFileSync('git', args, {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim();
    } catch {
      return '';
    }
  };
  try {
    if (run(['rev-parse', '--is-inside-work-tree']) !== 'true') return null;
    return {
      branch: run(['branch', '--show-current']) || '(detached HEAD)',
      commits: run(['log', '-5', '--oneline']),
      dirty: run(['status', '--porcelain']),
    };
  } catch {
    return null;
  }
}

/**
 * Idempotently ensure `entry` is gitignored in the given directory.
 * The handoff is treated as private session notes by default.
 */
export function ensureGitignore(dir, entry = '.claude/HANDOFF.md') {
  try {
    const file = join(dir, '.gitignore');
    const content = existsSync(file) ? readFileSync(file, 'utf8') : '';
    const present = content
      .split(/\r?\n/)
      .map((line) => line.trim())
      .includes(entry);
    if (present) return;
    const prefix = content.length && !content.endsWith('\n') ? '\n' : '';
    appendFileSync(file, `${prefix}\n# claude-handoff (session notes, private)\n${entry}\n`);
  } catch {
    /* never block on gitignore bookkeeping */
  }
}

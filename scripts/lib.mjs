// Shared helpers for claude-handoff hooks. Zero dependencies (Node stdlib only).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, appendFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** Read the hook event JSON from stdin. Never throws: returns {} on any problem. */
export function readStdin() {
  return new Promise((res) => {
    if (process.stdin.isTTY) return res({});
    let data = '';
    process.stdin.setEncoding('utf8');
    const timer = setTimeout(() => res(safeParse(data)), 2500);
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', () => {
      clearTimeout(timer);
      res(safeParse(data));
    });
    process.stdin.on('error', () => {
      clearTimeout(timer);
      res(safeParse(data));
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

/** Resolve (and normalize) the user's project directory. */
export function projectDir(input = {}) {
  // resolve() collapses any ".." segments so a stray CLAUDE_PROJECT_DIR can't
  // walk outside an absolute root via traversal sequences.
  return resolve(process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd());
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

// Redact the most common high-confidence secret shapes so they never reach the
// model, the handoff file, or a later session's injected context. Best-effort,
// not a guarantee — see SECURITY.md.
const TOKEN_PATTERNS = [
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, // AWS access key id
  /\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{10,}\b/g, // Stripe-style keys
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g, // GitHub tokens
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g, // Slack tokens
  /\bsk-(?:ant-)?[A-Za-z0-9_-]{20,}\b/g, // OpenAI / Anthropic style keys
  /\bAIza[0-9A-Za-z_-]{35}\b/g, // Google API key
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g, // JWT
  /-----BEGIN[ A-Z]*PRIVATE KEY-----[\s\S]*?-----END[ A-Z]*PRIVATE KEY-----/g, // PEM blocks
  /\b[Bb]earer\s+[A-Za-z0-9._-]{15,}\b/g, // bearer tokens
];

export function redactSecrets(text) {
  if (!text) return text;
  let out = text;
  for (const re of TOKEN_PATTERNS) out = out.replace(re, '[REDACTED]');
  // Credentials embedded in URLs: keep the scheme + host, drop user:pass.
  out = out.replace(/([A-Za-z][A-Za-z0-9+.-]*:\/\/)[^/\s:@]+:[^/\s:@]+@/g, '$1[REDACTED]@');
  return out;
}

/**
 * Idempotently ensure `entry` is gitignored in the given directory.
 * The handoff is treated as private session notes by default.
 * Returns true on success (or already present), false if it could not be written.
 */
export function ensureGitignore(dir, entry = '.claude/HANDOFF.md') {
  try {
    const file = join(dir, '.gitignore');
    const content = existsSync(file) ? readFileSync(file, 'utf8') : '';
    const present = content
      .split(/\r?\n/)
      .map((line) => line.trim())
      .includes(entry);
    if (present) return true;
    const prefix = content.length && !content.endsWith('\n') ? '\n' : '';
    appendFileSync(file, `${prefix}\n# claude-handoff (session notes, private)\n${entry}\n`);
    return true;
  } catch {
    return false;
  }
}

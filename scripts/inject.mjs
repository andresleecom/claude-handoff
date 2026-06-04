#!/usr/bin/env node
// SessionStart hook: re-inject the previous HANDOFF.md as additional context.
// Fail-safe: any error -> empty output + exit 0, so a session never breaks.
import { existsSync, readFileSync } from 'node:fs';
import { readStdin, handoffPath } from './lib.mjs';

try {
  const input = await readStdin();
  const file = handoffPath(input);

  if (!existsSync(file)) process.exit(0);
  const content = readFileSync(file, 'utf8').trim();
  if (!content) process.exit(0);

  const additionalContext =
    '# Handoff de tu sesión anterior\n\n' +
    'Esto es lo que dejaste la última vez. Úsalo para retomar sin repetir trabajo. ' +
    'Presta especial atención a los **callejones sin salida** (no los repitas). ' +
    'Antes de cerrar o de `/clear`, ejecuta `/handoff` para actualizar este archivo.\n\n' +
    '---\n\n' +
    content;

  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'SessionStart',
        additionalContext,
      },
    }),
  );
  process.exit(0);
} catch {
  process.exit(0);
}

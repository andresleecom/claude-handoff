#!/usr/bin/env node
// Detached background worker: read the transcript, distill it into HANDOFF.md
// via a cheap headless `claude -p --bare` call. Runs only as the safety net.
// Everything is best-effort and silent (it has no terminal).
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { gitInfo, ensureGitignore } from './lib.mjs';

const MODEL = process.env.CLAUDE_HANDOFF_MODEL || 'claude-haiku-4-5-20251001';
const MAX_DIGEST = 8 * 1024 * 1024; // stay well under the 10MB stdin cap

const SYSTEM = `Eres un analista de sesiones de Claude Code. A partir del registro de la sesión que recibes, produce el contenido de un archivo HANDOFF.md en español, conciso y 100% legible por humanos, para que la próxima sesión retome sin amnesia.

Usa EXACTAMENTE estas secciones, en este orden, omitiendo una solo si de verdad no hay nada que poner:

# 🤝 Handoff — <proyecto>
_Última actualización: <fecha y hora> · Rama: <branch>_

## 📝 Resumen
(2-4 frases: en qué se estaba trabajando y estado general)

## ✅ Decisiones tomadas
- <decisión> — <por qué>

## ⛔ Callejones sin salida (no repetir)
- <lo que se intentó> → <por qué falló o se descartó>

## 🔜 Próximos pasos
- [ ] <acción concreta>

## 📂 Archivos relevantes
- \`ruta\` — <qué cambió / por qué importa>

## 🌳 Estado de git
(usa el bloque de git que se te entrega, cópialo tal cual)

## ▶️ Cómo retomar
<comandos para arrancar, contexto de entorno, qué leer primero>

Reglas:
- Da prioridad y detalle a los callejones sin salida: es lo más valioso para no repetir trabajo.
- Sé específico y breve; nada de relleno.
- Devuelve SOLO el markdown del HANDOFF, sin texto adicional ni explicaciones.
- No incluyas ninguna firma, atribución ni mención de la herramienta que lo generó.`;

function buildDigest(transcriptPath) {
  const lines = readFileSync(transcriptPath, 'utf8').split(/\r?\n/);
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
        // intentionally skip tool_result / thinking / large outputs to stay cheap
      }
    }
  }
  let digest = out.join('\n');
  if (digest.length > MAX_DIGEST) digest = digest.slice(-MAX_DIGEST); // keep most recent
  return digest;
}

function gitMarkdown(info) {
  if (!info) return '_No es un repositorio git._';
  const parts = [`- Rama: \`${info.branch}\``];
  if (info.commits) parts.push(`- Últimos commits:\n\`\`\`\n${info.commits}\n\`\`\``);
  parts.push(
    info.dirty
      ? `- Sin commitear:\n\`\`\`\n${info.dirty}\n\`\`\``
      : '- Sin commitear: (árbol limpio)',
  );
  return parts.join('\n');
}

try {
  const transcript = process.env.HANDOFF_TRANSCRIPT;
  const proj = process.env.HANDOFF_PROJECT || process.cwd();
  if (!transcript || !existsSync(transcript)) process.exit(0);

  const digest = buildDigest(transcript);
  if (!digest.trim()) process.exit(0);

  const gitBlock = gitMarkdown(gitInfo(proj));

  // Everything goes through stdin to avoid shell-escaping a huge prompt.
  const prompt =
    `${SYSTEM}\n\n====\n\n` +
    `Bloque de estado de git (para la sección "Estado de git"):\n${gitBlock}\n\n` +
    `Registro de la sesión:\n${digest}`;

  const res = spawnSync('claude', ['-p', '--bare', '--model', MODEL], {
    input: prompt,
    encoding: 'utf8',
    shell: true, // resolves `claude` -> claude.cmd/.exe on Windows; args are flag-only/safe
    maxBuffer: 64 * 1024 * 1024,
  });

  // Only trust stdout on a clean exit. On failure (e.g. "Not logged in")
  // claude may print an error to stdout — never write that as the handoff.
  if (res.error || res.status !== 0) process.exit(0);

  const md = (res.stdout || '').trim();
  if (!md) process.exit(0);

  const file = join(proj, '.claude', 'HANDOFF.md');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${md}\n`, 'utf8');
  ensureGitignore(proj);
  process.exit(0);
} catch {
  try {
    const dataDir = process.env.CLAUDE_PLUGIN_DATA;
    if (dataDir) {
      const { appendFileSync } = await import('node:fs');
      appendFileSync(join(dataDir, 'handoff-debug.log'), `[${new Date().toISOString()}] distill failed\n`);
    }
  } catch {
    /* noop */
  }
  process.exit(0);
}

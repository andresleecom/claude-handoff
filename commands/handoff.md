---
description: Destila la sesión actual (decisiones, dead-ends, próximos pasos) en .claude/HANDOFF.md para retomar sin amnesia.
---

Crea o actualiza el handoff de esta sesión para que la próxima sesión (tú u otra persona) pueda retomar sin perder contexto.

## Pasos

1. **Reúne el estado de git** (si es un repositorio). Ejecuta:
   - `git branch --show-current`
   - `git log -5 --oneline`
   - `git status --porcelain`

   Si no es un repositorio git, omite esta parte sin error.

2. **Escribe `.claude/HANDOFF.md`** (sobrescribiendo el anterior, pero fusionando información útil previa en lugar de perderla) siguiendo EXACTAMENTE esta plantilla. Sé conciso y específico; omite una sección solo si de verdad no hay nada que poner:

   ```markdown
   # 🤝 Handoff — <nombre del proyecto>
   _Última actualización: <fecha y hora actual> · Rama: <branch>_

   ## 📝 Resumen
   <2-4 frases: en qué estábamos y estado general>

   ## ✅ Decisiones tomadas
   - <decisión> — <por qué>

   ## ⛔ Callejones sin salida (no repetir)
   - <lo que se intentó> → <por qué falló o se descartó>

   ## 🔜 Próximos pasos
   - [ ] <acción concreta>

   ## 📂 Archivos relevantes
   - `ruta` — <qué cambió / por qué importa>

   ## 🌳 Estado de git
   - Rama: <branch>
   - Últimos commits: <lista>
   - Sin commitear: <archivos>

   ## ▶️ Cómo retomar
   <comandos para arrancar, contexto de entorno, qué leer primero>
   ```

3. **Prioriza los callejones sin salida.** Es la sección más valiosa del handoff: documenta qué se intentó y por qué no funcionó, para que la próxima sesión no repita el mismo trabajo.

4. **Asegura la privacidad**: si `.claude/HANDOFF.md` no está en `.gitignore`, añádelo (estas notas son personales y no deberían commitearse por defecto).

## Reglas
- No incluyas ninguna firma, atribución ni mención de la herramienta que generó el archivo.
- Mantén el handoff breve y accionable: es un punto de partida, no una transcripción.

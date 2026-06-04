<div align="center">

# 🤝 claude-handoff

**Tu sesión de Claude Code olvida todo cuando la cierras. Esto lo arregla.**

Destila cada sesión en un `HANDOFF.md` legible —decisiones, **callejones sin salida** y próximos pasos— y lo reinyecta automáticamente cuando reanudas. Sin amnesia entre sesiones.

[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg)](LICENSE)
![Version](https://img.shields.io/badge/version-0.1.0-blue.svg)
![Zero dependencies](https://img.shields.io/badge/deps-0-brightgreen.svg)
![Cross-platform](https://img.shields.io/badge/Windows%20%C2%B7%20macOS%20%C2%B7%20Linux-supported-success.svg)

</div>

<!-- TODO: GIF demo (15s): trabajar → cerrar → reanudar → "ah, ya recuerdo dónde íbamos" -->

---

## El problema

Cierras Claude Code. Vuelves mañana. La conversación se fue: las decisiones que tomaste, **las tres cosas que ya intentaste y no funcionaron**, lo que faltaba por hacer. Vuelves a explicar todo. O peor: Claude vuelve a recorrer el mismo callejón sin salida que ya descartaste.

`--continue` recarga la conversación entera (y la infla). `/compact` resume de forma agresiva. `CLAUDE.md` hay que mantenerlo a mano. Ninguno captura **por qué algo no funcionó**.

## La solución

`claude-handoff` es un plugin puro (hooks + skill + markdown) que hace dos cosas:

- **Al cerrar** → destila la sesión en `.claude/HANDOFF.md`: resumen, decisiones, **dead-ends**, próximos pasos, estado de git y cómo retomar.
- **Al reanudar** → reinyecta ese handoff como contexto, automáticamente (también tras una compactación).

```text
Durante la sesión   ──  /handoff  ──▶  .claude/HANDOFF.md          (modelo vivo, máxima calidad)
Al cerrar           ──  SessionEnd ─▶  destila en 2.º plano  ──▶   .claude/HANDOFF.md   (red de seguridad)
Al reanudar/compact ──  SessionStart ─▶  HANDOFF.md  ──▶  contexto restaurado
```

## Instalación

En Claude Code:

```text
/plugin marketplace add andresleecom/claude-handoff
/plugin install claude-handoff@claude-handoff
```

Eso es todo. Cero dependencias, nada que configurar.

## Cómo funciona

| Pieza | Evento | Qué hace |
|------|--------|----------|
| `inject.mjs` | `SessionStart` (startup/resume/clear/compact) | Lee `.claude/HANDOFF.md` y lo inyecta como contexto. |
| `/handoff` | manual | El modelo **vivo** (que ya tiene todo en contexto) escribe el mejor handoff posible. |
| `capture.mjs` → `distill.mjs` | `SessionEnd` | Red de seguridad: si olvidaste `/handoff`, destila el transcript en segundo plano con un modelo barato (Haiku). No bloquea el cierre. |

El handoff vive en `.claude/HANDOFF.md` y se añade a tu `.gitignore` por defecto: son **notas personales**, no ensucian el repo.

## El formato (el diferenciador)

Otros plugins guardan "memoria". `claude-handoff` captura explícitamente lo que **no** debes repetir:

```markdown
# 🤝 Handoff — mi-proyecto
_Última actualización: 2026-06-04 18:20 · Rama: feature/auth_

## 📝 Resumen
Implementando login. El happy path funciona; falta refresh de tokens.

## ✅ Decisiones tomadas
- JWT en cookie httpOnly — por qué: evita exponer el token a JS.

## ⛔ Callejones sin salida (no repetir)
- Sesiones con tokens en memoria → se pierden al reiniciar el server. Descartado.
- Refresh en un interceptor de axios → bucle infinito en el 401. Abandonado.

## 🔜 Próximos pasos
- [ ] Endpoint POST /refresh con rotación de token.

## 🌳 Estado de git
- Rama: `feature/auth`
- Sin commitear: src/auth/session.ts

## ▶️ Cómo retomar
`npm run dev` y prueba el login en /login. Empieza por src/auth/session.ts.
```

## vs. otras opciones

| | claude-handoff | claude-mem | memory-toolkit | CLAUDE.md |
|---|:--:|:--:|:--:|:--:|
| Captura automática al cerrar | ✅ | ✅ | ✅ | ❌ |
| Reinyección automática al reanudar | ✅ | ✅ | ✅ | parcial |
| **Tracking de dead-ends** | ✅ | ❌ | ❌ | ❌ |
| 100% legible por humanos (markdown) | ✅ | ❌ (DB) | ✅ | ✅ |
| Git-aware (rama/commits/dirty) | ✅ | ❌ | parcial | ❌ |
| Cero dependencias | ✅ | ❌ | ❌ | — |
| Cross-platform (incl. Windows nativo) | ✅ | parcial | parcial | ✅ |

## Configuración

| Variable de entorno | Efecto |
|---|---|
| `CLAUDE_HANDOFF_AUTO=0` | Desactiva la red de seguridad automática (solo `/handoff` manual). |
| `CLAUDE_HANDOFF_MODEL` | Modelo del destilador en 2.º plano (por defecto `claude-haiku-4-5-20251001`). |

## FAQ

**¿Funciona sin conexión?** La reinyección y `/handoff` sí (son locales). La red de seguridad automática al cerrar necesita una llamada al modelo.

**¿Cuánto cuesta?** La reinyección y `/handoff` no añaden coste extra. La red de seguridad usa Haiku (barato) y solo cuando no escribiste un handoff fresco. Desactívala con `CLAUDE_HANDOFF_AUTO=0`.

**¿Funciona en Windows?** Sí. Los hooks son Node.js puro (no bash/jq), probado en Windows, macOS y Linux.

**¿Commitea el `HANDOFF.md`?** No por defecto: se añade a `.gitignore` como notas personales. Quítalo de ahí si quieres compartirlo con tu equipo.

**¿Cómo desactivo la captura automática?** `CLAUDE_HANDOFF_AUTO=0` en tu entorno. La reinyección y `/handoff` seguirán funcionando.

**¿No entra en bucle al llamarse a sí mismo?** No: la destilación usa `claude -p --bare` (sin auto-discovery de plugins) y un guard de entorno anti-recursión.

## Roadmap

- [ ] Memoria por rama (`.claude/handoff/<branch>.md`).
- [ ] Presupuesto de tokens / inyección selectiva.
- [ ] Hook `PreCompact` que refresca el handoff antes de compactar.
- [ ] Soporte cross-tool (que otros agentes lean el mismo `HANDOFF.md`).
- [ ] Histórico y búsqueda de handoffs.

## Contribuir

Issues y PRs bienvenidos. El plugin es deliberadamente pequeño y sin dependencias; mantengámoslo así.

## Licencia

[MIT](LICENSE) © Andres Lee

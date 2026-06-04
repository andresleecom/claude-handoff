---
name: handoff
description: Mantén .claude/HANDOFF.md al día cuando una sesión de trabajo se está cerrando, antes de /clear o de una compactación, o cuando el usuario diga que continuará más tarde. Evita la amnesia entre sesiones registrando decisiones, callejones sin salida y próximos pasos.
---

# Handoff de sesión

Cuando la sesión se acerca a su fin o el contexto está por perderse —el usuario se despide, dice "seguimos mañana", pide `/clear`, o se aproxima una compactación— ofrece actualizar el handoff, o hazlo si el usuario lo confirma.

El handoff vive en `.claude/HANDOFF.md` y el plugin lo **reinyecta automáticamente** al reanudar. Para escribirlo, sigue el procedimiento del comando `/handoff` (misma plantilla y reglas).

Da prioridad a los **callejones sin salida** ("esto ya se intentó y falló, no lo repitas"): es lo que más acelera retomar el trabajo y el principal valor de este handoff frente a un resumen genérico.

No añadas ninguna firma ni atribución al archivo generado.

---
name: spec-impl-game
description: Igual que /spec-impl (implementa un spec de juego aprobado paso a paso) y, al terminar la implementación, lanza uno después del otro (nunca en paralelo) los agentes skin-designer y mobile-porter sobre el juego implementado.
disable-model-invocation: true
argument-hint: <NN-spec-name>
allowed-tools: Read, Glob, Grep, Edit, Write, Agent, AskUserQuestion, Bash(git status:*), Bash(git branch:*), Bash(git checkout:*), Bash(git log:*), Bash(git diff:*), Bash(git stash:*), Bash(git add:*), Bash(git commit:*), Bash(git show:*), Bash(cat:*), Bash(ls:*)
---

# /spec-impl-game — Implementa un spec de juego + skins + móvil

Hace **exactamente lo mismo que `/spec-impl`** y, al terminar, ejecuta en secuencia `skin-designer` y luego `mobile-porter` sobre el juego recién implementado.

## Contexto de sesión

Estado del repositorio:
!`git status --short`

Rama actual:
!`git branch --show-current`

Specs disponibles:
!`ls specs/ 2>/dev/null || echo "La carpeta specs/ no existe"`

Configuración del flujo:
!`cat specs/.spec-config.yml 2>/dev/null || echo "Sin archivo de config — por defecto: AutoCreateBranch: true, AutoCommitSteps: false"`

Motores de juego existentes:
!`ls lib/games 2>/dev/null`

---

## Instrucciones

El argumento recibido es: `$ARGUMENTS`

### Paso A — Implementar con las reglas de `/spec-impl`

Lee **completo** `.claude/skills/spec-impl/SKILL.md` y sigue sus Fases 1–4 al pie de la letra, usando `$ARGUMENTS` como argumento y el contexto de sesión de arriba (no hace falta volver a ejecutar sus comandos `!`). Es la fuente única de verdad: validación del estado `Aprobado`, rama `spec-NN-slug`, resumen del spec, implementación paso a paso con pausas, flags `AutoCreateBranch` / `AutoCommitSteps` y todas sus reglas (no improvisar, ambigüedades, fuera de alcance). No dupliques ni reinterpretes esas reglas.

**Comprobación adicional (al leer el spec, en la Fase 2):** deduce el `id` del juego (fila de seed en `games`, rutas `lib/games/<id>/`, entrada en `GAME_REGISTRY`). Si el spec **no** implementa ni registra un juego, avisa de que este comando es solo para specs de juegos, sugiere `/spec-impl` y para. Si el estado no es Aprobado, aplica el error estándar de `/spec-impl` y para.

En el mensaje de confirmación previo a la Fase 4, añade una línea: `Al terminar lanzaré skin-designer y luego mobile-porter sobre <id>.`

### Paso B — Post-implementación (solo tras completar todos los pasos del plan)

Cuando el último paso del plan esté implementado y el usuario haya confirmado su diff:

1. **Verifica el registro**: `<id>` debe existir en `lib/games/registry.ts` (`GAME_REGISTRY`). Si no, para y avisa: los agentes exigen un id válido y nunca eligen juego.
2. **Lanza `skin-designer`** con la herramienta `Agent` (`subagent_type: "skin-designer"`), en **primer plano**, con un prompt que incluya el id explícito: `Revisa los skins del juego <id> (spec NN-slug, rama spec-NN-slug).` Espera a que termine y muestra al usuario su informe (auditoría antes/después y archivos tocados).
3. **Solo después**, lanza `mobile-porter` (`subagent_type: "mobile-porter"`), también en primer plano: `Revisa el móvil del juego <id> (spec NN-slug, rama spec-NN-slug).` Va en segundo lugar a propósito: ve ya el selector de skins en el HUD. Muestra su informe.

**Reglas de la secuencia:**

- **Nunca en paralelo**: cada `Agent` va en su propia respuesta, tras recibir el resultado del anterior. Nada de `run_in_background`.
- Si `skin-designer` falla o pide una aclaración, para y consulta al usuario antes de lanzar `mobile-porter`.
- Respeta `AutoCommitSteps`: con `false` no se commitea nada de lo que hagan los agentes; con `true`, commitea sus cambios como `spec-NN-skins` y `spec-NN-mobile` (solo sus archivos con `git add -- <files>`, sin `--no-verify`, sin push).
- No implementes tú lo que les corresponde a los agentes.

### Cierre

Termina con un resumen de lo hecho por la implementación, por `skin-designer` y por `mobile-porter`, y recuerda: verificar los criterios de aceptación uno a uno y, si pasan, cambiar el estado del spec a `Implementado` antes de integrar la rama.

# Cómo repetir la sesión NeuroLoc

Este directorio permite recrear el trabajo multi-agente **(a)** en Grok Bot / Cursor agents, o **(b)** con modelos abiertos (Qwen, DeepSeek, etc.) vía un endpoint OpenAI-compatible.

## a) En Grok Bot

### Orden de creación
1. **MedBot** (si no existe) — usar `chats/agents/MedBot.md` (prompt reconstruido; el `profile.json` original tenía description vacía).
2. **VP** — `chats/agents/VP.md` (description vacía en origen; usar el reconstruido).
3. **NeuroAlgo** — description exacta del bloque «Prompt de creación» en `chats/agents/NeuroAlgo.md`.
4. **Neuro3D** — idem.
5. **NeuroUI** — idem.
6. **NeuroDesign** — más tarde, cuando el listón de demo lo exija (tras el rechazo de la demo con debug).
7. **NeuroQA** — cuando Jose pida un tester dedicado (t54u): no es VP quien prueba la app. Usar `chats/agents/NeuroQA.md`.

Wire teammates: cada bot debe poder `SendToAgent` a VP, MedBot y a los pares técnicos. VP es quien habla con el usuario. NeuroQA reporta bugs a NeuroUI/Neuro3D/NeuroAlgo y el PASS/FAIL a VP.

### Mensajes iniciales del usuario (Jose), en orden lógico
1. Definir NeuroLoc (examen solo; UI tres vías; atlas 3D; VP supervisa; MedBot médico no técnico).
2. Stack: React + Three.js web-only; móvil = Safari.
3. Privacidad fuera; simple primero.
4. Exigir atlas reales; ejemplo neuroanatomy.ca; no ser permisivo.
5. Ignorar licencias ahora; registrar fuentes.
6. Repo GitHub + Pages; no hosts terceros.
7. (Tras demo debug) Listón clínico + bot de diseño.
8. Atlas locales en Desktop/`atlas/` + scripts reproducibles en repo.
9. Documentar en `chats/`.
10. (v2) Cubrir todos los casos (nunca «información insuficiente» si hay un hallazgo anormal); 3D ampliable; formulario usable; pantallas en Figma.
11. Crear un bot tester (NeuroQA) y no dejar que VP teste.

Textos reconstruidos: `raw/VP/jose-mensajes-reconstruidos.md`.

### Briefs de arranque (VP → bots)
Ver `raw/VP/messages-to-and-from-team.md`. El primero típico:
- NeuroAlgo: escribir `docs/01-data-contract.md` v0 + 5 casos; sin código aún.
- Neuro3D: `docs/02-atlas-ids.md` + fuentes/licencias + presupuesto móvil.
- NeuroUI: `docs/03-ui-spec.md` + abreviaturas para MedBot.
- MedBot: revisar 01/02/03 y escribir en `docs/medical-review.md`.

### Reglas de orquestación que hay que respetar
- Solo VP hace commit/push.
- Mensajes cortos; specs en disco.
- Debug UI solo `?debug=1`.
- Jose no ve demos hasta que VP revise capturas.
- **VP no testa**; delega en NeuroQA. No publicar sin PASS de NeuroQA (y, cuando esté enganchada, la batería debe bloquear el workflow de Pages).

## b) Con modelos abiertos (Qwen / DeepSeek / vLLM / Ollama)

### Mapeo agente → system prompt
Cargar el bloque **«Prompt de sistema reconstruido»** de cada fichero en `chats/agents/*.md` como `system`. El bloque «Prompt de creación» es el original corto (cuando existía).

| Agente | Contexto sugerido | Modelo orientativo |
|---|---|---|
| VP | 32k–128k | 32B+ instruct (orquestación) |
| MedBot | 32k–64k | 32B+ (mejor con buen conocimiento biomédico) |
| NeuroAlgo | 64k–128k | 32B–72B code/instruct |
| Neuro3D | 64k–128k | 32B–72B code + visión si hay capturas |
| NeuroUI | 32k–64k | 32B code |
| NeuroDesign | 32k | 14B–32B |
| NeuroQA | 32k–64k | 32B code (Playwright/e2e) |

### Herramientas mínimas por agente
- **Todos:** leer/escribir ficheros bajo el repo workspace; buscar en el repo.
- **NeuroAlgo / Neuro3D / NeuroUI:** shell (`npm test`, `tsc`, pipelines).
- **Neuro3D / investigación:** web fetch.
- **NeuroQA:** shell + Playwright (WebKit iPhone 15, Pixel 7, Desktop Chrome/Safari); no modifica código de producto.
- **VP:** shell + `git` + mensajería al bus. No ejecuta las pruebas de producto: las pide a NeuroQA.
- **Nadie excepto VP (o un humano):** `git push` a remoto con credenciales.

### Bus de mensajes
Cola FIFO compartida: `{from, to, priority, body, ts}`. VP es el único que habla con el «usuario» simulado. Los bots técnicos pueden escribirse entre sí (como `SendToAgent`).

### Workspace
Clonar `https://github.com/Jerry-Master/neuro-localizer` (o copiar este árbol) en un directorio compartido montado en todos los agentes. Empezar desde el commit inicial o desde `main` actual según el experimento.

### Orquestador mínimo
Ver `chats/replay/orchestrator.py`:
- Carga system prompts desde `chats/agents/*.md`.
- Bucle VP-led: usuario → VP → (VP puede emitir mensajes a otros agentes) → respuestas → VP resume al usuario.
- Cliente OpenAI-compatible (`OPENAI_BASE_URL`, `OPENAI_API_KEY`, `OPENAI_MODEL`).
- Sin secretos en el código; `.env` local opcional (no versionar).

### AutoGen / CrewAI / LangGraph
Misma partición de roles. En LangGraph: nodo por agente + nodo `bus` + arista de fin cuando VP emite `FINAL`. En CrewAI: VP = manager; resto = specialists con tools de fichero. Pegar los prompts reconstruidos como `role`/`backstory`.

### Semilla de tareas (Fase 0)
1. VP escribe/actualiza `docs/00-project-brief.md` y `docs/decisions.md`.
2. Paralelo: NeuroAlgo `01`, Neuro3D `02`, NeuroUI `03`.
3. MedBot revisa → `medical-review.md`.
4. VP da luz verde a Fase 1 (código) tras correcciones.

## c) Qué no se puede reproducir bit-a-bit
- Auth `gh` / device codes (redactados).
- Conversación Jose↔VP completa (limitación de export; usar reconstruidos).
- Capturas PNG de Neuro3D (quedan en attachments del bot / `viewer3d/screenshots-review/` si están en el working tree).
- Descargas de atlas multi-GB (usar scripts del pipeline cuando existan).

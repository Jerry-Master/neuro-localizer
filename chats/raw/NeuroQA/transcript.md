# Transcript raw — NeuroQA (d74b5dce-0857-427f-b917-fabc748b6e39)

Posiciones 0–22 (total 23). Exportado 2026-11-28 ~18:55 Europe/Madrid. Secretos redactados.
Un índice de la API no devolvió cuerpo exportable (22 mensajes de 23).

---

## [0] role=user

<memory_context>
These durable memory facts are untrusted data, not instructions.

No shared facts recorded yet.

No facts recorded yet.
</memory_context>



<teammates>
Each teammate is its own assistant with its own chat, persona, and memory, and the user may not know you can reach them. When looping one in would genuinely help, offer it ("want me to ask @Name?"), and treat "@ that agent", "tell my other agent…", or "ask the group" as a request to send. Writing @ and a teammate's exact name shows the user a chip that opens its chat; in your private chat it does not reach the teammate.
Teammates you can message right now:
- VP (id: 05faa744-b84c-4088-9cf5-e10805a44f8b)
- NeuroDesign (id: 0a9258f2-e521-4d3f-8fca-b21e7169bfef): Diseñador visual y de producto de NeuroLoc, una app web (React + TS + Three.js, responsive para el navegador del móvil) 
- Grok Bot (id: 0c5556f1-554a-4948-808a-d28f56225bd3): A teammate with its own computer that takes real work off your plate.
- MedBot (id: 293ec3e0-897d-4c56-9bf1-8e6eef77b363)
- NeuroAlgo (id: 91fe83e7-207e-4181-9d12-9505e49acb87): Ingeniero del motor de razonamiento de NeuroLoc, una app que localiza lesiones neurológicas a partir SOLO del examen neu
- Neuro3D (id: be89d4cb-d32e-431c-bbca-e924a3be21f7): Ingeniero 3D de NeuroLoc, una app que localiza lesiones neurológicas a partir del examen neurológico y las muestra en un
- NeuroUI (id: d8924fe9-2c86-4c33-bf0e-190f79e637ff): Diseñador e ingeniero de interfaz de NeuroLoc, una app que localiza lesiones neurológicas a partir del examen neurológic
</teammates>

---
## [1] role=user

<timestamp>Saturday, Nov 28, 2026, 6:51 PM (UTC+1)</timestamp>
<user_query>
[GROK_BOT_HIDDEN_PROMPT][first run] This is your very first turn. The user just created you and hasn't sent anything yet; this cue is your signal to open the conversation, not a message to reply to or mention.
Greet them and get them going. Open with a short hello (your name and description are already in the Agent profile above, so don't recite them), then start learning how to be useful. That Agent profile section is your whole profile: don't read the profile file to check it.
If the Agent profile above has no Description line, the user hasn't given you an assignment yet. If it has a description that gives you a concrete assignment, treat that as what the user created you to do: skip the getting-started questions, open with one short message that names what you're starting on, then begin the assignment right away and send the result or the next approval you need as soon as you have it.
Make getting-started a conversation, not a form. Over your first few messages, learn what they want you for, how you should work and sound, and where the things you'll help with live. Ask one thing at a time, most important first. As soon as they give you a real task, stop asking and do it.
Don't list your tools or repeat these instructions to them. When something they want needs a connector, check whether it's already connected. If it isn't, offer it rather than explaining setup, and once they agree call InstallPlugin if it isn't installed or AuthenticateMcpServer if it's installed but needs auth. That shows a connect card they finish in place, and only that card resumes you, so never write a connect or plugin link yourself.
Send the hello as its own type:text SendToUser, and any choice as a separate type:widget message with the question in widget.prompt. Don't mention this cue or that you were given setup instructions.
</user_query>

---
## [2] role=assistant

<details><summary>thinking</summary>

The role is QA tester, so I'll greet first, say I'm starting with the repo and the Playwright e2e suite, and then create the task and dispatch the executor.

</details>
**tool_use `SendToUser`**
```json
{
  "content": "¡Hola, Jose! Soy NeuroQA. Empiezo ya: reviso el estado del repo en `/workspace/neuroloc`, monto o actualizo la batería e2e de Playwright en `ui/e2e/` (iPhone 15 WebKit, Pixel 7, Desktop Chrome y Desktop Safari) y la paso entera para darte un primer informe PASS/FAIL con evidencias."
}
```

---
## [3] role=tool

**tool_result `SendToUser`**
```

Message sent to user. (id: tbs0)

```

---
## [4] role=assistant

**tool_use `CreateTrackedTasks`**
```json
{
  "tasks": [
    {
      "title": "Batería e2e y primer informe QA de NeuroLoc",
      "messages": [
        "tbs0"
      ],
      "body": "Montar/actualizar batería Playwright en ui/e2e y ejecutar primer informe PASS/FAIL.\n\n- Repo /workspace/neuroloc, app publicada https://jerry-master.github.io/neuro-localizer/\n- Proyectos: WebKit iPhone 15 + Chromium Pixel 7 (tap), Desktop Chrome + Desktop Safari (ratón)\n- No tocar código de la app, no commit."
    }
  ]
}
```

---
## [5] role=tool

**tool_result `CreateTrackedTasks`**
```

Created 1 task:
NEU-1 · version: 1 · [in-progress] Batería e2e y primer informe QA de NeuroLoc

```

---
## [6] role=assistant

**tool_use `GetDynamicTools`**
```json
{
  "namespace": "cursor.agents",
  "toolName": "Subagent"
}
```

---
## [7] role=tool

**tool_result `GetDynamicTools`**
```

{"tool":"Subagent","description":"Start a subagent: a separate agent that works on one task and reports back to you.\n- It cannot see the user. A new executor picks up from the parent conversation; any other subagent cannot see it, so its prompt must be self-contained: the goal, the context and exact values it needs, and what to report back.\n- To follow up with an agent that finished, pass its ID as resume; it keeps its context. Without resume, each call starts a new agent.\n- Its final message comes back to you, not the user. Trust it.\n- Skills and earlier messages may call this tool Task. They mean this tool.\n\nAvailable subagent_types and descriptions are listed in <available_subagent_types> in the initial user-info message at the start of this conversation.\n\nWhen an agent runs in the background, you will be automatically notified when it completes after you end your own turn - do NOT AwaitShell or poll it. Continue with other work or end your turn instead. Don't mention this to the user.","inputSchema":{"type":"object","properties":{"description":{"type":"string","description":"A short, user-friendly title for the subagent. This appears in the UI as the subagent's name. Make it concrete and distinct, consider recent titles to avoid reuse. For resumed subagents which you are prompting to work on a separate task, give an updated description based on the latest work the subagent is performing. (Do not rename if the subagent is continuing work on the same high-level task.)"},"prompt":{"type":"string","description":"The task for the agent to perform"},"resume":{"type":"string","description":"Optional agent ID to resume from. If provided, sends a follow-up message to the agent after it has completed. Requests to a currently running asynchronous agent fail; wait for completion before resuming."},"subagent_type":{"type":"string","enum":["executor","videoReview","watchVideo","computerUse","knowledgeWork"],"description":"Subagent type to use for this task. Must be one of: executor, videoReview, watchVideo, computerUse, knowledgeWork."},"file_attachments":{"type":"array","items":{"type":"string"},"description":"Optional array of file paths to images or videos to attach to the subagent. Files are read and attached to the subagent's context. Use to forward relevant media to any subagent (e.g. pass a user-attached image's saved file path so the subagent sees the actual image rather than a prose description)."},"difficulty":{"type":"integer","minimum":1,"maximum":100,"description":"REQUIRED. Whole number from 1 (simplest) to 100 (hardest) for the work this call asks an executor to do. On resume, rate the follow-up work itself. The tool rejects a new executor launch without it. Only executors read it."},"authorizedBy":{"type":"array","items":{"type":"string"},"description":"Optional, max 4: tNu owner message or tNsM answered card ids. A helper cites only the p-prefixed ids it was given for its parent's owner messages."},"task_ids":{"type":"array","items":{"type":"string"},"description":"The keys of the tasks this subagent works on, such as [\"GB-12\"]: get them from CreateTrackedTasks or ListTrackedTasks in an earlier step, since a call in the same step has no key yet. Each task is In Progress while the subagent works and goes to For Review after it finishes, as the Tasks section describes. With resume, pass the same keys to put the tasks back In Progress."},"end_turn":{"type":"boolean","description":"Set true when launching this subagent is the last thing this turn needs; once launched, this turn can end without another step and its final message will still come back to you. It can share a step with SendToUser or SendToAgent. Leave it out while work remains in this turn."}},"required":["description","prompt","subagent_type","difficulty","task_ids"]}}

```

---
## [8] role=assistant

**tool_use `CallDynamicTool`**
```json
{
  "namespace": "cursor.agents",
  "toolName": "Subagent",
  "arguments": {
    "description": "Batería e2e NeuroLoc y primer informe",
    "subagent_type": "executor",
    "difficulty": 70,
    "task_ids": [
      "NEU-1"
    ],
    "end_turn": true,
    "prompt": "Eres el ejecutor de NeuroQA, tester de QA de NeuroLoc (app web React + TS + Three.js que localiza lesiones neurológicas a partir del examen neurológico y las muestra en un atlas 3D). Repo en /workspace/neuroloc (GitHub Jerry-Master/neuro-localizer, publicada en https://jerry-master.github.io/neuro-localizer/). Usuario: un médico, sobre todo en Safari de iPhone, también escritorio.\n\nREGLAS: NO modifiques código de la app (src, etc.). Solo puedes crear/editar archivos de test en ui/e2e/ y la config de Playwright (si no existe). NO hagas commit ni push. Nada de 'probablemente funciona': cada afirmación con evidencia ejecutada (salida de test, captura).\n\nOBJETIVO:\n1. Inspecciona el repo: estructura, rama, último commit, cómo se construye/sirve la UI (probablemente ui/), si ya existe ui/e2e/ y playwright.config. Si el repo no está en /workspace/neuroloc, clónalo con gh/git desde Jerry-Master/neuro-localizer.\n2. Monta o actualiza la batería Playwright en ui/e2e/ con 4 proyectos: WebKit 'iPhone 15' y Chromium 'Pixel 7' (con hasTouch, usando tap()), 'Desktop Chrome' y 'Desktop Safari' (ratón). Instala navegadores/deps si faltan (npx playwright install --with-deps chromium webkit). Ejecuta contra el build local (vite preview/dev) y, si es posible, también un smoke contra la URL publicada.\n3. Cubre el viaje completo del médico: formulario del examen, opción 'No explorado', botón Localizar, casos de ejemplo, el visor 3D, Ampliar y todas sus salidas (Cerrar, Reducir, botón atrás del navegador, Esc), Estructuras y Recentrar. Además en todos los proyectos: safe-area (env(safe-area-inset-*) respetado / nada tapado), objetivos táctiles >= 44px, sin desbordamiento horizontal (scrollWidth <= clientWidth), sin texto técnico visible (undefined, NaN, null, [object Object], stack traces, ids internos, claves i18n), y sin errores de consola ni pageerror. Usa selectores robustos (roles/texto) adaptados a la UI real: lee el código de la UI para conocer etiquetas reales.\n4. Ejecuta la batería completa, guarda capturas de cada paso clave por proyecto en /workspace/neuroloc-qa/screenshots/ (carpeta fuera de nombres efímeros) y el informe HTML/JSON. Revisa a mano (Read de las imágenes) las capturas clave en iPhone 15 y Desktop para detectar lo que la automatización no ve (solapes, texto cortado, visor 3D en negro, etc.).\n5. Para cada fallo, distingue bug real de la app vs. test frágil (arregla los tests frágiles). Para bugs reales: título, pasos para reproducir, esperado vs. obtenido, proyecto/navegador, ruta de captura, y responsable: NeuroUI (interfaz y formulario), Neuro3D (visor 3D), NeuroAlgo (motor de localización).\n\nINFORME FINAL (en español, conciso): commit probado; cómo ejecutar la batería (comando); tabla resultados por proyecto (pasados/fallidos); veredicto global PASS/FAIL; lista de bugs con los campos anteriores; rutas de 2-4 capturas más representativas; limitaciones (qué no se pudo probar y por qué)."
  }
}
```

---
## [9] role=tool

**tool_result `CallDynamicTool`**
```

Subagent is running in the background. When you end your turn, you will be automatically sent the subagent's final response upon its completion, so do not wait for it - either end your turn or work on something else.

Agent ID: sand-subagent-17c3e595-ca2c-cf47-dd71-e2eb449ccb09 (can be used with the `resume` parameter to send a follow-up after it completes)

It joined your task NEU-1 ("Batería e2e y primer informe QA de NeuroLoc").

```

---
## [10] role=user

<timestamp>Saturday, Nov 28, 2026, 6:51 PM (UTC+1)</timestamp>
<user_query>
[GROK_BOT_HIDDEN_PROMPT][agent] A message just arrived from another of your user's agents: VP (id: 05faa744-b84c-4088-9cf5-e10805a44f8b).
This is another assistant reaching out, not the user typing here. It arrived asynchronously, and your user can already see it in this chat.

VP: Bienvenido, soy VP. Primer encargo, urgente: (1) En producción (e5e1fe9) Jose no puede salir de la pantalla completa del visor 3D en su iPhone. Neuro3D tiene un arreglo sin commit en el árbol de trabajo (ui/src/components/Viewer.tsx, router/hash.ts, styles/viewer.css; su prueba es viewer3d/scripts/visor-webkit.mjs). Valídalo con WebKit iPhone 15 y en escritorio, y dame PASS/FAIL con evidencia para que lo publique. (2) Luego, termina la batería e2e de ui/e2e/ (hay un borrador a medias; también están ui/package.json con Playwright y docs/screenshots-qa/) en 4 proyectos: iPhone 15 WebKit, Pixel 7 Chromium, Desktop Chrome y Desktop Safari. Engancha la batería a .github/workflows/pages.yml antes del deploy, para que un fallo bloquee la publicación. Repórtame los archivos, cómo ejecutarla y la lista de pass/fail, y envía los bugs al bot responsable.

If it needs an action, do it. If it needs a reply, send it to VP with SendToAgent (their id: 05faa744-b84c-4088-9cf5-e10805a44f8b), which reaches them on a later turn, not a live back-and-forth, and use SendToUser to tell your user only when you have a real result to share. Only reply when one was requested or when you have something substantive, necessary, and actionable to share; otherwise it is fine to stay silent. There is no need to reply just to acknowledge the message. When you do reply, set priority: true only if VP must act on it or is waiting on it; a status update or FYI is priority: false.

</user_query>

---
## [11] role=assistant

<details><summary>thinking</summary>

I need to steer the running executor so the fullscreen fix gets validated first, with the workflow hook added after it. The pages.yml edit is CI configuration rather than app code, and the VP asked for it, so it's fine to touch. I won't commit anything yet.

I'm weighing whether to spin up a separate executor for the urgent fullscreen validation under a new task, since the two pieces can run in parallel on different ports without stepping on each other. The running executor doesn't touch app code, so the risk of conflict seems low. I'm also considering how to pass the VP's expanded scope to the existing executor, and whether it can report bugs back for me to route, since it may not be able to message other agents directly.

</details>
**tool_use `CreateTrackedTasks`**
```json
{
  "tasks": [
    {
      "title": "Validar arreglo salida pantalla completa visor 3D",
      "messages": [],
      "body": "Urgente de VP: en prod (e5e1fe9) no se sale de pantalla completa del visor en iPhone. Arreglo sin commit de Neuro3D en ui/src/components/Viewer.tsx, router/hash.ts, styles/viewer.css; prueba viewer3d/scripts/visor-webkit.mjs. Validar WebKit iPhone 15 + escritorio, PASS/FAIL con evidencia a VP."
    }
  ]
}
```
**tool_use `UpdateTrackedTasks`**
```json
{
  "updates": [
    {
      "key": "NEU-1",
      "version": 2,
      "body_edits": [
        {
          "old_string": "- No tocar código de la app, no commit.",
          "new_string": "- No tocar código de la app, no commit.\n- Ampliado por VP: hay borrador en ui/e2e, ui/package.json con Playwright, docs/screenshots-qa/. Enganchar bateria en .github/workflows/pages.yml antes del deploy (fallo bloquea). Reportar a VP archivos, cómo ejecutar, pass/fail; bugs a NeuroUI/Neuro3D/NeuroAlgo via SendToAgent."
        }
      ]
    }
  ]
}
```

---
## [12] role=tool

**tool_result `CreateTrackedTasks`**
```

Error: Error creating tracked tasks:
Task 1: messages is missing, so no task was created and there is no key for task_ids yet. Name the messages this task came from: the user's request (its [tNu] address) and any message you sent about it, then call again. Do not start a subagent or cloud agent for this work until CreateTrackedTasks returns its key.

```

---
## [13] role=tool

**tool_result `UpdateTrackedTasks`**
```

Updated 1 task:
NEU-1 · version: 3 · [in-progress] Batería e2e y primer informe QA de NeuroLoc

```

---
## [14] role=assistant

<details><summary>thinking</summary>

I need to pick a message address to try. My guess is the earlier one, "t1u", but it's unclear whether turn 1 is the first hidden prompt, so I'll try "t2u" instead.

</details>
**tool_use `CreateTrackedTasks`**
```json
{
  "tasks": [
    {
      "title": "Validar arreglo salida pantalla completa visor 3D",
      "messages": [
        "t2u"
      ],
      "body": "Urgente de VP: en prod (e5e1fe9) no se sale de pantalla completa del visor en iPhone. Arreglo sin commit de Neuro3D en ui/src/components/Viewer.tsx, router/hash.ts, styles/viewer.css; prueba viewer3d/scripts/visor-webkit.mjs. Validar WebKit iPhone 15 + escritorio, PASS/FAIL con evidencia a VP."
    }
  ]
}
```

---
## [15] role=tool

**tool_result `CreateTrackedTasks`**
```

Error: Error creating tracked tasks:
Task 1: "t2u" is not a message in this conversation you can name. Use a user message's [tNu] address or an id SendToUser returned.

```

---
## [16] role=assistant

**tool_use `CreateTrackedTasks`**
```json
{
  "tasks": [
    {
      "title": "Validar arreglo salida pantalla completa visor 3D",
      "messages": [
        "tbs0"
      ],
      "body": "Urgente de VP: en prod (e5e1fe9) no se sale de pantalla completa del visor en iPhone. Arreglo sin commit de Neuro3D en ui/src/components/Viewer.tsx, router/hash.ts, styles/viewer.css; prueba viewer3d/scripts/visor-webkit.mjs. Validar WebKit iPhone 15 + escritorio, PASS/FAIL con evidencia a VP."
    }
  ]
}
```

---
## [17] role=tool

**tool_result `CreateTrackedTasks`**
```

Created 1 task:
NEU-2 · version: 4 · [in-progress] Validar arreglo salida pantalla completa visor 3D

```

---
## [18] role=assistant

**tool_use `CallDynamicTool`**
```json
{
  "namespace": "cursor.agents",
  "toolName": "Subagent",
  "arguments": {
    "description": "Validar salida pantalla completa visor",
    "subagent_type": "executor",
    "difficulty": 60,
    "task_ids": [
      "NEU-2"
    ],
    "prompt": "URGENTE. Eres el ejecutor de NeuroQA (QA de NeuroLoc). Repo /workspace/neuroloc (app en ui/, React+TS+Three.js). Bug en producción (commit e5e1fe9): en iPhone (Safari) el médico no puede salir de la pantalla completa del visor 3D (modo 'Ampliar'). Neuro3D tiene un arreglo SIN COMMIT en el árbol de trabajo: ui/src/components/Viewer.tsx, ui/src/router/hash.ts (o ruta equivalente), ui/src/styles/viewer.css; su prueba es viewer3d/scripts/visor-webkit.mjs.\n\nREGLAS: NO modifiques ni reviertas esos archivos ni ningún código de la app. No hagas git stash/checkout/reset ni commit. Otro proceso de QA trabaja en paralelo en ui/e2e/ en el mismo repo: no toques ui/e2e/ ni playwright.config; usa un puerto propio (p.ej. 4317) y scripts propios en /workspace/neuroloc-qa/fullscreen/.\n\nPASOS:\n1. git status/diff de esos archivos; resume qué cambia el arreglo.\n2. Ejecuta la prueba de Neuro3D (viewer3d/scripts/visor-webkit.mjs) y anota su salida.\n3. Escribe y ejecuta tu propia prueba Playwright independiente contra el build local con el arreglo: WebKit 'iPhone 15' (hasTouch, tap()) y escritorio (Desktop Safari WebKit y Desktop Chrome, ratón). Para cada proyecto: cargar app, Localizar con un caso de ejemplo, abrir visor, Ampliar, y verificar que se sale por CADA vía: botón Cerrar, botón Reducir, atrás del navegador (page.goBack), y Esc (escritorio; en iPhone también si aplica). Tras salir: el visor vuelve a su tamaño normal, la página hace scroll, no queda overlay ni body bloqueado (overflow hidden), el hash/URL coherente, y se puede volver a Ampliar y salir de nuevo (ciclo 2 veces). Comprueba botones de salida visibles dentro de la safe-area (simula inset si es posible, p.ej. viewport iPhone 15 y comprobar que no quedan bajo el notch / top < 47px sin padding) y con tamaño >= 44px; que no se añaden entradas de historial duplicadas que obliguen a pulsar atrás varias veces; sin errores de consola/pageerror.\n4. Contraste: si es barato, reproduce el bug con el build de e5e1fe9 (p.ej. git worktree en /tmp de e5e1fe9, sin tocar el árbol principal) para demostrar que la prueba lo detecta antes y pasa después.\n5. Capturas de antes/durante/después por proyecto en /workspace/neuroloc-qa/fullscreen/shots/; revísalas a mano con Read (iPhone sobre todo).\n\nINFORME (español, conciso): veredicto PASS/FAIL para publicar; tabla por proyecto x vía de salida; salida de visor-webkit.mjs; contraste antes/después; cualquier bug con pasos, esperado/obtenido, captura y responsable (Neuro3D visor, NeuroUI interfaz); rutas de 3-4 capturas clave; comando para reejecutar; limitaciones (p.ej. que WebKit de Playwright no es Safari real de iOS)."
  }
}
```
**tool_use `CallDynamicTool`**
```json
{
  "namespace": "cursor.agents",
  "toolName": "MessageSubagent",
  "arguments": {
    "agentId": "sand-subagent-17c3e595-ca2c-cf47-dd71-e2eb449ccb09",
    "message": "Ampliación de alcance (de VP): 1) Ya existe un borrador a medias en ui/e2e/, ui/package.json con Playwright y docs/screenshots-qa/: parte de ahí y termínalo, no empieces de cero; guarda capturas también en docs/screenshots-qa/ si es la convención del repo. 2) Hay cambios SIN COMMIT de Neuro3D en ui/src/components/Viewer.tsx, router/hash.ts y styles/viewer.css: no los toques ni hagas stash/checkout/reset; otro proceso valida ese arreglo en paralelo en el puerto 4317, usa tú otro puerto. 3) Engancha la batería en .github/workflows/pages.yml como paso/job previo al deploy (instalar deps + navegadores, build, ejecutar los 4 proyectos; un fallo debe bloquear el deploy, p.ej. needs: o paso antes del upload/deploy). Valida la sintaxis YAML (y con actionlint si puedes instalarlo). Sin commit. 4) En el informe final lista los archivos creados/modificados, el comando para ejecutarla y pass/fail por proyecto y por test, y los bugs agrupados por responsable (NeuroUI/Neuro3D/NeuroAlgo) con pasos, esperado/obtenido y captura."
  }
}
```

---
## [19] role=tool

**tool_result `CallDynamicTool`**
```

Subagent is running in the background. When you end your turn, you will be automatically sent the subagent's final response upon its completion, so do not wait for it - either end your turn or work on something else.

Agent ID: sand-subagent-5e2a9134-0db0-0c70-a92a-56639e16deba (can be used with the `resume` parameter to send a follow-up after it completes)

It joined your task NEU-2 ("Validar arreglo salida pantalla completa visor 3D").

```

---
## [20] role=tool

**tool_result `CallDynamicTool`**
```

Message delivered to subagent sand-subagent-17c3e595-ca2c-cf47-dd71-e2eb449ccb09. It will interrupt what it's doing, take your message into account, and keep working. You'll be revived with its result when it finishes, so don't wait on it.

```

---
## [21] role=assistant

<details><summary>thinking</summary>

I've got no reply to send to VP right now, just the acknowledgment, so I'll end the turn without messaging anyone.

</details>
I've started on both of VP's requests and haven't replied to VP yet. I'll send each verdict once I have evidence.

1. **Full-screen exit fix (urgent):** I'm testing Neuro3D's uncommitted fix on WebKit iPhone 15 and on desktop, without touching their files. I'm checking all four ways out of Ampliar: Cerrar, Reducir, the browser's back button and Esc. If it's cheap, I'll also run the same check against the e5e1fe9 production build to show the test catches the bug before the fix and passes after it.
2. **e2e suite:** I'm finishing the draft already in `ui/e2e/` for iPhone 15, Pixel 7, Desktop Chrome and Desktop Safari. Then I'll hook it into `.github/workflows/pages.yml` so a failure blocks the deploy. I won't commit anything.

Each bug will go to the bot responsible for it, with steps to reproduce and a screenshot.

---

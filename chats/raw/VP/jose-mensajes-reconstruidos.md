# Mensajes de Jose (reconstruidos) — 2026-11-28 Europe/Madrid

Fuentes: `docs/decisions.md`, memoria workstream, resumen compactado VP, turnos t12u/t15u/t16u/t19u visibles en el contexto del executor. No es un dump byte-a-byte de la transcript VP.

## Decisiones atribuidas a Jose (docs/decisions.md)
1. Stack = web React.js + Three.js; responsive en navegador móvil (sin app nativa).
2. Privacidad ignorada de momento. Prioridad: que funcione a la primera y arquitectura simple.
3. Exigir atlas REALES; «no hay fuente abierta» requiere búsqueda exhaustiva documentada (señaló https://www.neuroanatomy.ca/3D/CWbrainstemPG.html).
4. Licencias ignoradas de momento (contactará autores después). Registrar fuente/autor/licencia en docs/asset-sources.md.
5. Código canónico en github.com/Jerry-Master/neuro-localizer (main) + GitHub Pages. Nada de hosts de terceros.
6. Próxima demo = modelo 3D completo y realista, interfaz clínica pulida, sin debug. Se crea NeuroDesign.

## Turnos posteriores (texto aproximado / literal cuando disponible)
- **t12u**: pide que lo siguiente que se le enseñe sea el modelo 3D entero (tronco y médula realistas, irrigación realista, navegable, intuitivo, usable por médico), no una versión con elementos de debug/técnicos. Sugiere bot de diseño.
- **t15u**: ve que no se subieron los atlas en raw (le parece bien); pide clonar el repo en el Desktop de su Mac y guardar atlas originales en carpeta `atlas/`; pide que el bot suba al repo los scripts para regenerar glbs desde los originales.
- **t16u**: «ya tienes permisos» (local execution) tras fallos de copia de atlas.
- **t19u**: mientras el resto trabaja, documentar: carpeta `chats/` con system prompts, todo lo necesario para repetir la sesión (Grok Bot o Qwen/DeepSeek), conversaciones en raw, e informe ejecutivo (blockers, correcciones médicas/diseño, dificultades y soluciones).

# Mensajes de Jose (reconstruidos) — 2026-11-28 Europe/Madrid

Fuentes: `docs/decisions.md`, memoria workstream, resumen compactado VP, turnos visibles en el parent del documentador, y briefs de VP en las transcripts de los bots. No es un dump byte-a-byte de la transcript VP.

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

## Peticiones v2 (reconstruidas a partir de los briefs de VP a los bots, ~17:50–18:30)

No se dispone del texto literal de estos turnos (anteriores a t32u y no presentes en el parent del documentador). El contenido se infiere de lo que VP encargó:

- Cubrir **todos** los casos: al pulsar Localizar con exploraciones que incluyen un hallazgo anormal no debe aparecer «no hay información suficiente»; siempre una localización (aunque sea de nivel grueso y con incertidumbre). «Insuficiente» solo con cero anormales, y entonces decir qué explorar.
- **Ampliar** el 3D a pantalla completa, usable en iPhone Safari, con **como máximo 3 controles** (demasiadas opciones).
- El formulario **cuesta de rellenar**: todo normal por defecto, solo tocar lo alterado; secciones plegables, botones grandes, «Localizar» fijo.
- Poner en Figma las **ventanas reales** de la app (formulario, dictado/foto + revisar, resultados con visor, y la nueva vista 3D a pantalla completa).

## Turnos t32u–t55u (texto literal o casi literal, parent Jose↔VP, Europe/Madrid)

- **t32u**: «y en mi maquina en atlas no hay nada, dijiste q lo ibas a descargar ahi».
- **t33u**: «has consumido el 67%, intenta tener una segunda versión usable para antes del 75%».
- **t34s1** (respuesta al widget «¿Qué hago con Figma?»): «Subo el plan de Figma, avísame para subirlas».
- **t35u**: «pero como lo subo, hay alguna manera facil y rapida?».
- **t36u**: «ah nono, eso no, entonces esperate al limite, yo no pago, tiene q haber una forma de crearlo en el plan gratis».
- **t38u**: «no puedes hacerlo tu? tienes un ordenador, me logeo si hace falta».
- **t39u**: «usa figma como si fueras un humano».
- **t42u**: «70%, se ha conseguido q el 3d sea expandible a pantalla completa? se ha simplificado la introducción de datos? se ha testeado q todo funcione?».
- **t46u**: «i also want to have the atlas locally in .nii format so that i can open them themselves the raw atlases. did the download finish?».
- **t48u**: «sube todos los cambios al repo para que pueda verlo en la pagina, esta ya todo lo q te pedi listo?».
- **t51u**: «no se puede salir de pantalla completa, añade un tester q se encargue de probar estos detalles para que el usuario no se sienta frustado y no falle nada».
- **t53u**: «also test in web».
- **t54u**: «but create a tester bot, dont test yourself, you are the vicepresident».
- **t55u**: «actualiza los chats y revisa si la descarga del atlas ha terminado».

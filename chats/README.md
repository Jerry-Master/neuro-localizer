# chats/ — documentación de la sesión multi-agente NeuroLoc

Paquete para entender, auditar y **repetir** el trabajo del 2026-11-28 (Jose + VP + MedBot + NeuroAlgo + Neuro3D + NeuroUI + NeuroDesign + NeuroQA).

Todo el texto narrativo está en **español**. Las transcripts raw se conservan tal cual (con secretos redactados).

## Índice

| Ruta | Contenido |
|---|---|
| [INFORME-EJECUTIVO.md](./INFORME-EJECUTIVO.md) | Objetivo, equipo, cronología, blockers, correcciones MedBot/NeuroDesign/Jose, estado, siguientes pasos |
| [REPLAY.md](./REPLAY.md) | Cómo recrear la sesión en Grok Bot o con Qwen/DeepSeek/vLLM/Ollama |
| [replay/](./replay/) | Orquestador Python mínimo + `requirements.txt` |
| [agents/](./agents/) | Un `.md` por agente: prompt de creación exacto + prompt **reconstruido** |
| [raw/](./raw/) | Transcripts completas por agente (`transcript.md` + `transcript.jsonl`) y material VP |

### Agentes

- [agents/VP.md](./agents/VP.md)
- [agents/MedBot.md](./agents/MedBot.md)
- [agents/NeuroAlgo.md](./agents/NeuroAlgo.md)
- [agents/Neuro3D.md](./agents/Neuro3D.md)
- [agents/NeuroUI.md](./agents/NeuroUI.md)
- [agents/NeuroDesign.md](./agents/NeuroDesign.md)
- [agents/NeuroQA.md](./agents/NeuroQA.md)

### Raw

- `raw/<Agente>/profile.json` — perfil al exportar
- `raw/<Agente>/transcript.md` — conversación cronológica (texto, thinking, tool calls)
- `raw/<Agente>/transcript.jsonl` — misma data en JSONL
- `raw/VP/messages-to-and-from-team.md` — tráfico VP↔bots extraído
- `raw/VP/jose-mensajes-reconstruidos.md` — mensajes de Jose reconstruidos
- `raw/VP/session-summary-compactado.md` — summary parcial pasado al documentador

## Limitaciones

1. La transcript **completa** Jose↔VP no se pudo leer con `ReadTranscript`/`SearchTranscripts` desde el subagente de documentación (el id de VP resolvía a la sesión del executor). Se documenta con summary/reconstrucción + tráfico entre bots. En la actualización de las ~18:55 se añadieron los turnos t32u–t55u (visibles en el parent) y las peticiones v2 anteriores, reconstruidas a partir de los briefs de VP en las transcripts de los bots.
2. Subagentes `sand-subagent-*` no tienen carpeta propia; su trabajo aparece en la transcript del bot padre y en el working tree.
3. Secretos (tokens `gh`, device codes, claim links, passwords, emails no públicos) están **redactados**.

## Relación con el resto del repo

Specs vivas: `docs/00-project-brief.md`, `docs/decisions.md`, `docs/medical-review.md`, `docs/04-design-system.md`, `docs/04b-demo-cleanup.md`.  
Código: `algo/`, `viewer3d/`, `ui/`.  
Site: https://jerry-master.github.io/neuro-localizer/

**No hacer commit/push desde este paquete sin VP** (el pedido de Jose fue que VP gestione el git).

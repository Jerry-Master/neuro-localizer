#!/usr/bin/env python3
"""
Orquestador mínimo VP-led para rejugar NeuroLoc contra un endpoint OpenAI-compatible
(vLLM, Ollama, OpenAI, etc.). Sin secretos: usa variables de entorno.

Uso:
  export OPENAI_BASE_URL=http://127.0.0.1:8000/v1
  export OPENAI_API_KEY=dummy
  export OPENAI_MODEL=qwen2.5-32b-instruct
  python orchestrator.py --repo /path/to/neuro-localizer --agents-dir ../agents

El «usuario» escribe por stdin. VP responde. Si VP imprime una línea:
  SEND <AgentName>: <mensaje>
se encola un turno para ese agente. FIN termina.
"""
from __future__ import annotations

import argparse
import os
import re
import sys
from pathlib import Path

try:
    from openai import OpenAI
except ImportError:
    print("Instala dependencias: pip install -r requirements.txt", file=sys.stderr)
    raise

AGENT_FILES = ["VP.md", "MedBot.md", "NeuroAlgo.md", "Neuro3D.md", "NeuroUI.md", "NeuroDesign.md", "NeuroQA.md"]
SEND_RE = re.compile(r"^SEND\s+(\w+)\s*:\s*(.*)$", re.I)
SYS_RE = re.compile(
    r"## Prompt de sistema reconstruido.*?\n\n(.*?)(?=\n## |\Z)",
    re.S | re.I,
)
CREATE_RE = re.compile(
    r"## Prompt de creación.*?```\n(.*?)```",
    re.S | re.I,
)


def load_prompt(path: Path) -> str:
    text = path.read_text(encoding="utf-8")
    m = SYS_RE.search(text)
    if m:
        body = m.group(1).strip()
        # quitar blockquote markers
        body = "\n".join(
            ln[2:] if ln.startswith("> ") else ln for ln in body.splitlines()
        )
        return body
    m = CREATE_RE.search(text)
    if m:
        return m.group(1).strip()
    return text[:4000]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", type=Path, required=True, help="Ruta al repo neuro-localizer")
    ap.add_argument(
        "--agents-dir",
        type=Path,
        default=Path(__file__).resolve().parent.parent / "agents",
    )
    ap.add_argument("--max-peer-turns", type=int, default=3)
    args = ap.parse_args()

    client = OpenAI(
        base_url=os.environ.get("OPENAI_BASE_URL", "http://127.0.0.1:11434/v1"),
        api_key=os.environ.get("OPENAI_API_KEY", "dummy"),
    )
    model = os.environ.get("OPENAI_MODEL", "llama3.1")

    systems: dict[str, str] = {}
    for name in AGENT_FILES:
        p = args.agents_dir / name
        if not p.exists():
            continue
        agent = p.stem
        systems[agent] = load_prompt(p) + (
            f"\n\nWorkspace del repo: {args.repo}. "
            "No inventes rutas fuera de ese árbol. "
            "Si necesitas hablar con otro agente, el orquestador solo reacciona a líneas "
            "'SEND <Nombre>: <mensaje>' emitidas por VP (o, en subturnos, por el agente activo)."
        )

    if "VP" not in systems:
        print("Falta VP.md", file=sys.stderr)
        sys.exit(1)

    histories: dict[str, list[dict]] = {k: [] for k in systems}

    print("NeuroLoc replay. Escribe como Jose. Comandos: FIN")
    while True:
        try:
            user = input("\nJose> ").strip()
        except EOFError:
            break
        if not user:
            continue
        if user.upper() == "FIN":
            break

        histories["VP"].append({"role": "user", "content": user})
        vp = client.chat.completions.create(
            model=model,
            messages=[{"role": "system", "content": systems["VP"]}, *histories["VP"]],
            temperature=0.3,
        )
        vp_text = vp.choices[0].message.content or ""
        histories["VP"].append({"role": "assistant", "content": vp_text})
        print(f"\nVP> {vp_text}")

        # Peer turns requested by VP
        peers = SEND_RE.findall(vp_text)
        for _ in range(args.max_peer_turns):
            if not peers:
                break
            name, msg = peers.pop(0)
            if name not in systems:
                print(f"[bus] agente desconocido: {name}")
                continue
            histories[name].append({"role": "user", "content": f"Mensaje de VP: {msg}"})
            resp = client.chat.completions.create(
                model=model,
                messages=[
                    {"role": "system", "content": systems[name]},
                    *histories[name],
                ],
                temperature=0.2,
            )
            text = resp.choices[0].message.content or ""
            histories[name].append({"role": "assistant", "content": text})
            print(f"\n{name}> {text[:2000]}")
            # Relays back to VP
            histories["VP"].append(
                {
                    "role": "user",
                    "content": f"[agent:{name}] {text}",
                }
            )
            peers.extend(SEND_RE.findall(text))

    print("Fin.")


if __name__ == "__main__":
    main()

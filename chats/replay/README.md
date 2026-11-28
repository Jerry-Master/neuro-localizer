# replay/

Orquestador mínimo para rejugar NeuroLoc con un LLM OpenAI-compatible.

```bash
cd chats/replay
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
export OPENAI_BASE_URL=http://127.0.0.1:11434/v1   # Ollama / vLLM
export OPENAI_API_KEY=dummy
export OPENAI_MODEL=qwen2.5:32b
python orchestrator.py --repo ../.. --agents-dir ../agents
```

No incluye credenciales ni push a GitHub. Ver `../REPLAY.md`.

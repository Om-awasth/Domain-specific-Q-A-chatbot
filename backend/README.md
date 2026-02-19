# Domain-Specific Q&A Chatbot Backend (RAG)

## Run

1. Copy `.env.example` to `.env`
2. Set `AI_PROVIDER` (`openai`, `gemini`, or `ollama`)
3. Add your provider API key (`OPENAI_API_KEY` or `GOOGLE_API_KEY`)
4. Install dependencies
5. Start server

```bash
cd backend
npm install
npm run dev
```

## API

- `GET /api/chat/domains`
  - Returns only major domains for UI dropdown: `{ domains: [{ key, label }] }`

- `POST /api/chat/ask`
  - Body: `{ "question": "What is RAG?", "domain": "programming-fundamentals" }`
  - `domain` is optional; if omitted, backend auto-detects major domain using internal subdomain keywords.
  - Returns: `{ answer, sources, domain, domainLabel, domainSelectionMode }`

## Knowledge Files

- `data/knowledge.json` (required)
- `data/knowledge.pdf` (optional)

If FAISS is not available locally, the backend automatically uses cosine similarity fallback.

## Provider Notes

- OpenAI defaults:
  - `LLM_MODEL=gpt-4o-mini`
  - `EMBEDDING_MODEL=text-embedding-3-small`
- Gemini defaults:
  - `LLM_MODEL=gemini-1.5-flash`
  - `EMBEDDING_MODEL=text-embedding-004`

- Ollama defaults (local):
  - `LLM_MODEL=qwen2.5`
  - `EMBEDDING_MODEL=nomic-embed-text`
  - `OLLAMA_HOST=http://localhost:11434`

To use Ollama locally, install Ollama and pull the models:

```bash
ollama pull qwen2.5
ollama pull nomic-embed-text
```

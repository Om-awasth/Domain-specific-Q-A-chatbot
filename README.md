# LLM-Powered Domain-Specific Q&A Chatbot (RAG)

Interactive chatbot with React + Tailwind frontend and Node.js + Express backend using Retrieval-Augmented Generation.

## Architecture

- `frontend/` — React chat UI
- `backend/` — Express API, RAG pipeline, vector search

Flow:

1. User asks question in React UI
2. UI sends HTTP request to backend
3. Backend embeds question
4. Vector store retrieves relevant context
5. Context + question sent to LLM
6. Answer returned as JSON and rendered in UI

## Setup

### 1) Backend

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

Set `.env` values:

- `AI_PROVIDER=openai` and `OPENAI_API_KEY=...`
- or `AI_PROVIDER=gemini` and `GOOGLE_API_KEY=...`

Optional:

- Add `backend/data/knowledge.pdf`
- Update `backend/data/knowledge.json`

### 2) Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on `http://localhost:5173` and calls backend at `http://localhost:5001` by default.

To override API URL, set `VITE_API_BASE_URL` in frontend environment.

## API

- `POST /api/chat/ask`
  - body: `{ "question": "..." }`
  - response: `{ answer, sources }`

## Notes

- FAISS is attempted through `faiss-node` (optional dependency).
- If FAISS is unavailable on your machine, cosine similarity fallback is used automatically.

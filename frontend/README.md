# RAG Assistant UI (React + Vite)

Chat UI for the FastAPI backend in `src/rag_pipeline_classic/api.py`.

## Development (hot reload)

```bash
# terminal 1 - backend, from the project root
uv run uvicorn rag_pipeline_classic.api:app --reload

# terminal 2 - frontend
cd frontend
npm install
npm run dev          # http://localhost:5173
```

The Vite dev server proxies `/chat`, `/ingest`, `/documents` and `/health` to
`http://127.0.0.1:8000` (override with `VITE_API_TARGET=http://host:port npm run dev`).

## Production

```bash
cd frontend && npm run build   # writes frontend/dist
```

FastAPI serves `frontend/dist` at `/ui/` (and redirects `/` there), so only the backend needs to run:
http://127.0.0.1:8000

## Structure

```
src/
  api.js                      fetch helpers for /documents, /ingest, /chat
  App.jsx                     state: messages, busy/status, settings, documents
  utils.js
  components/
    Sidebar.jsx               documents list + selection, ingest form, settings, session info
    Header.jsx                title, document scope, Idle/Thinking/Error status
    ChatMessages.jsx          history, empty state, thinking indicator, errors + retry
    AssistantMessage.jsx      markdown answer, [n] citations as clickable chips
    SourcesPanel.jsx          Sources used / Retrieved / Reranked tabs
    Composer.jsx              input: Enter to send, Shift+Enter newline
  index.css                   all styles
```

// API client for the FastAPI backend (src/rag_pipeline_classic/api.py).
//   GET  /documents -> [{source, chunks}]
//   POST /ingest    {file_path}                              -> {file, chunks, message}
//   POST /upload    multipart file                           -> {file, chunks, message}
//   POST /chat      {question, use_reranker, debug, sources} -> {answer, source[], retrieved[], reranked[]}

// Empty = same origin (Vite dev proxy, or FastAPI serving the build). Override with VITE_API_BASE.
const API_BASE = import.meta.env.VITE_API_BASE || ''

// JSON fetch that turns FastAPI's {detail} errors into readable Error messages.
async function request(path, options = {}) {
  let res
  try {
    // FormData bodies (file uploads) must let the browser set the multipart Content-Type itself
    const isForm = options.body instanceof FormData
    res = await fetch(API_BASE + path, {
      headers: isForm ? {} : { 'Content-Type': 'application/json' },
      ...options,
    })
  } catch {
    throw new Error("Can't reach the server. Is the API running?")
  }

  let data = null
  try {
    data = await res.json()
  } catch {
    /* non-JSON body */
  }

  if (!res.ok) {
    const detail = data?.detail
    throw new Error(
      typeof detail === 'string' ? detail : detail ? JSON.stringify(detail) : `Request failed (${res.status})`,
    )
  }
  return data
}

export function getDocuments() {
  return request('/documents')
}

export function ingestDocument(filePath) {
  return request('/ingest', { method: 'POST', body: JSON.stringify({ file_path: filePath }) })
}

// Upload a file from the user's computer; the backend saves it to docs/ and ingests it
export function uploadDocument(file) {
  const form = new FormData()
  form.append('file', file)
  return request('/upload', { method: 'POST', body: form })
}

export function chat({ question, useReranker, sources }) {
  return request('/chat', {
    method: 'POST',
    body: JSON.stringify({
      question,
      use_reranker: useReranker,
      debug: true, // always fetch retrieved/reranked lists so "Show sources" needs no refetch
      sources: sources.length ? sources : null, // null = search all documents
    }),
  })
}

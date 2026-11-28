import { useRef, useState } from 'react'

export default function Sidebar({
  documents,
  docsState,
  selected,
  onToggleDocument,
  onRefreshDocuments,
  onIngest,
  onUpload,
  showSources,
  onShowSourcesChange,
  useReranker,
  onUseRerankerChange,
  onNewChat,
  session,
}) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">R</div>
        <div>
          <div className="brand-name">RAG Assistant</div>
          <div className="brand-sub">Chat with your documents</div>
        </div>
      </div>

      <button className="btn btn-new" type="button" onClick={onNewChat}>
        ＋ New chat
      </button>

      {/* Documents: list + choose which ones to chat with */}
      <section className="side-section">
        <div className="side-heading">
          <span>Documents</span>
          <button className="icon-btn" type="button" title="Refresh list" onClick={onRefreshDocuments}>
            ↻
          </button>
        </div>
        <p className="side-hint">
          {selected.length
            ? `Chatting with ${selected.length} selected document${selected.length > 1 ? 's' : ''}.`
            : 'Select documents to chat with. None selected = all.'}
        </p>
        <DocumentList documents={documents} docsState={docsState} selected={selected} onToggle={onToggleDocument} />
        <IngestForm onIngest={onIngest} onUpload={onUpload} />
      </section>

      {/* Settings */}
      <section className="side-section">
        <div className="side-heading">
          <span>Settings</span>
        </div>
        <Toggle label="Show sources" checked={showSources} onChange={onShowSourcesChange} />
        <Toggle label="Use reranker" checked={useReranker} onChange={onUseRerankerChange} />
      </section>

      {/* Session info */}
      <section className="side-section side-session">
        <div className="side-heading">
          <span>Session</span>
        </div>
        <dl className="session-info">
          <dt>Started</dt>
          <dd>{session.start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</dd>
          <dt>Questions</dt>
          <dd>{session.questions}</dd>
          <dt>Documents</dt>
          <dd>{session.selectedCount ? `${session.selectedCount} selected` : 'All'}</dd>
          <dt>Reranker</dt>
          <dd>{session.useReranker ? 'On' : 'Off'}</dd>
        </dl>
      </section>
    </aside>
  )
}

function DocumentList({ documents, docsState, selected, onToggle }) {
  if (docsState.loading && !documents.length) return <p className="doc-empty">Loading…</p>
  if (docsState.error) return <p className="doc-empty error">{docsState.error}</p>
  if (!documents.length) return <p className="doc-empty">No documents yet. Ingest one below.</p>

  return (
    <ul className="doc-list">
      {documents.map((d) => {
        const isSelected = selected.includes(d.source)
        const ext = (d.source.split('.').pop() || 'DOC').slice(0, 4).toUpperCase()
        return (
          <li key={d.source} className={`doc-item ${isSelected ? 'selected' : ''}`}>
            <label title={d.source}>
              <input type="checkbox" checked={isSelected} onChange={() => onToggle(d.source)} />
              <span className="doc-icon">{ext}</span>
              <span className="doc-meta">
                <span className="doc-name">{d.source}</span>
                <span className="doc-chunks">{d.chunks} chunks</span>
              </span>
            </label>
          </li>
        )
      })}
    </ul>
  )
}

const ACCEPTED_TYPES = '.pdf,.txt,.md'

// Add a document: pick a file from this computer (POST /upload),
// or type a path that already exists on the server (POST /ingest).
function IngestForm({ onIngest, onUpload }) {
  const [path, setPath] = useState('')
  const [state, setState] = useState({ kind: '', text: '' }) // '' | 'busy' | 'ok' | 'error'
  const fileRef = useRef(null)
  const busy = state.kind === 'busy'

  // Shared runner: shows progress, then the result or error
  const run = async (label, action) => {
    setState({ kind: 'busy', text: `${label}… large files can take a minute.` })
    try {
      const r = await action()
      setState({ kind: 'ok', text: `${r.file}: ${r.message} (${r.chunks} chunks)` })
      return true
    } catch (err) {
      setState({ kind: 'error', text: err.message })
      return false
    }
  }

  const onFileChosen = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // allow choosing the same file again later
    if (!file || busy) return
    await run(`Uploading ${file.name}`, () => onUpload(file))
  }

  const submit = async (e) => {
    e.preventDefault()
    const p = path.trim()
    if (!p || busy) return
    if (await run('Ingesting', () => onIngest(p))) setPath('')
  }

  return (
    <form className="ingest-form" onSubmit={submit}>
      <span className="side-label">Add document</span>

      {/* Hidden native file input, opened by the Browse button */}
      <input ref={fileRef} type="file" accept={ACCEPTED_TYPES} hidden onChange={onFileChosen} />
      <button type="button" className="btn btn-browse" disabled={busy} onClick={() => fileRef.current?.click()}>
        📄 Browse… <span className="browse-hint">PDF, TXT, MD</span>
      </button>

      <label htmlFor="ingest-path" className="side-label side-label-muted">
        or enter a path on the server
      </label>
      <div className="ingest-row">
        <input
          id="ingest-path"
          type="text"
          placeholder="docs/report.pdf"
          autoComplete="off"
          value={path}
          disabled={busy}
          onChange={(e) => setPath(e.target.value)}
        />
        <button className="btn btn-small" type="submit" disabled={busy || !path.trim()}>
          Ingest
        </button>
      </div>
      <div className={`ingest-status ${state.kind}`} role="status">
        {state.text}
      </div>
    </form>
  )
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track" />
      <span>{label}</span>
    </label>
  )
}

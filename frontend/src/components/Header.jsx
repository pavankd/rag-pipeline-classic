const STATUS_TEXT = { idle: 'Idle', thinking: 'Thinking…', error: 'Error' }

export default function Header({ status, selected }) {
  const scope =
    selected.length === 0 ? 'All documents' : selected.length === 1 ? selected[0] : `${selected.length} documents`

  return (
    <header className="header">
      <div className="header-title">
        <h1>RAG Assistant</h1>
        <span className="scope-label" title={selected.length ? selected.join(', ') : 'Searching every ingested document'}>
          {scope}
        </span>
      </div>
      <div className={`status status-${status.kind}`} role="status" aria-live="polite">
        <span className="status-dot" />
        <span>{status.text || STATUS_TEXT[status.kind]}</span>
      </div>
    </header>
  )
}

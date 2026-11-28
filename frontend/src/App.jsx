import { useCallback, useEffect, useRef, useState } from 'react'
import { chat, getDocuments, ingestDocument, uploadDocument } from './api'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
import ChatMessages from './components/ChatMessages'
import Composer from './components/Composer'

// Message shapes kept in memory for the session:
//   { id, role: 'user', text }
//   { id, role: 'assistant', answer, sources, retrieved, reranked }
//   { id, role: 'error', text, question }
let nextId = 1

export default function App() {
  // ---- Chat state ----
  const [messages, setMessages] = useState([])
  const [busy, setBusy] = useState(false) // a /chat request is in flight (blocks double sends)
  const [status, setStatus] = useState({ kind: 'idle' }) // idle | thinking | error

  // ---- Settings ----
  const [showSources, setShowSources] = useState(true)
  const [useReranker, setUseReranker] = useState(true)

  // ---- Documents ----
  const [documents, setDocuments] = useState([])
  const [docsState, setDocsState] = useState({ loading: true, error: null })
  const [selected, setSelected] = useState([]) // empty = chat with all documents

  const [sessionStart] = useState(() => new Date())
  const busyRef = useRef(false)

  // Load the list of ingested documents from the backend
  const loadDocuments = useCallback(async () => {
    setDocsState({ loading: true, error: null })
    try {
      const docs = await getDocuments()
      setDocuments(docs)
      // forget selections for documents that no longer exist
      setSelected((sel) => sel.filter((s) => docs.some((d) => d.source === s)))
      setDocsState({ loading: false, error: null })
      setStatus((s) => (s.text === 'Offline' ? { kind: 'idle' } : s))
    } catch (err) {
      setDocuments([])
      setDocsState({ loading: false, error: err.message })
      setStatus({ kind: 'error', text: 'Offline' })
    }
  }, [])

  useEffect(() => {
    loadDocuments()
  }, [loadDocuments])

  // Send a question through the full RAG pipeline (POST /chat)
  const sendMessage = useCallback(
    async (text) => {
      const question = text.trim()
      if (!question || busyRef.current) return // prevent empty and double sends
      busyRef.current = true

      setMessages((m) => [...m, { id: nextId++, role: 'user', text: question }])
      setBusy(true)
      setStatus({ kind: 'thinking' })

      try {
        const data = await chat({ question, useReranker, sources: selected })
        setMessages((m) => [
          ...m,
          {
            id: nextId++,
            role: 'assistant',
            answer: data.answer || '',
            sources: data.source || [],
            retrieved: data.retrieved,
            reranked: data.reranked,
          },
        ])
        setStatus({ kind: 'idle' })
      } catch (err) {
        setMessages((m) => [...m, { id: nextId++, role: 'error', text: err.message, question }])
        setStatus({ kind: 'error' })
      } finally {
        busyRef.current = false
        setBusy(false)
      }
    },
    [useReranker, selected],
  )

  // Retry a failed question: drop the error and the user message it belongs to, then resend
  const retry = useCallback(
    (errorMsg) => {
      setMessages((m) => {
        const idx = m.findIndex((x) => x.id === errorMsg.id)
        const prev = m[idx - 1]
        const dropUser = prev?.role === 'user' && prev.text === errorMsg.question
        return m.filter((x, i) => i !== idx && !(dropUser && i === idx - 1))
      })
      sendMessage(errorMsg.question)
    },
    [sendMessage],
  )

  const clearChat = () => {
    if (busy) return
    setMessages([])
    setStatus({ kind: 'idle' })
  }

  const toggleDocument = (source) =>
    setSelected((sel) => (sel.includes(source) ? sel.filter((s) => s !== source) : [...sel, source]))

  // Ingest by server path, then refresh the documents list
  const ingest = async (path) => {
    const result = await ingestDocument(path)
    await loadDocuments()
    return result
  }

  // Upload a file picked in the browser (saved to docs/ and ingested), then refresh the list
  const upload = async (file) => {
    const result = await uploadDocument(file)
    await loadDocuments()
    return result
  }

  return (
    <div className={`app ${showSources ? '' : 'hide-sources'}`}>
      <Sidebar
        documents={documents}
        docsState={docsState}
        selected={selected}
        onToggleDocument={toggleDocument}
        onRefreshDocuments={loadDocuments}
        onIngest={ingest}
        onUpload={upload}
        showSources={showSources}
        onShowSourcesChange={setShowSources}
        useReranker={useReranker}
        onUseRerankerChange={setUseReranker}
        onNewChat={clearChat}
        session={{
          start: sessionStart,
          questions: messages.filter((m) => m.role === 'user').length,
          selectedCount: selected.length,
          useReranker,
        }}
      />

      <main className="main">
        <Header status={status} selected={selected} />
        <ChatMessages
          messages={messages}
          busy={busy}
          onSuggestion={sendMessage}
          onRetry={retry}
          onShowSources={() => setShowSources(true)}
        />
        <Composer busy={busy} onSend={sendMessage} />
      </main>
    </div>
  )
}

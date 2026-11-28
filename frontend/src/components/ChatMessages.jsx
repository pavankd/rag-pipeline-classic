import { useEffect, useRef } from 'react'
import AssistantMessage from './AssistantMessage'

const SUGGESTIONS = ['Summarize the key points', 'What are the main risks mentioned?', 'What were the total revenues?']

export default function ChatMessages({ messages, busy, onSuggestion, onRetry, onShowSources }) {
  const scrollRef = useRef(null)

  // Auto-scroll to the newest message (and to the thinking indicator)
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, busy])

  return (
    <div className="chat" ref={scrollRef}>
      <div className="messages">
        {messages.length === 0 && !busy && (
          <div className="empty">
            <div className="empty-mark">R</div>
            <h2>Ask anything about your documents</h2>
            <p>Answers are grounded in your uploaded files, with citations you can check.</p>
            <div className="suggestions">
              {SUGGESTIONS.map((s) => (
                <button key={s} type="button" className="suggestion" onClick={() => onSuggestion(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => {
          if (m.role === 'user') {
            return (
              <div key={m.id} className="msg msg-user">
                <div className="bubble">{m.text}</div>
              </div>
            )
          }
          if (m.role === 'assistant') {
            return <AssistantMessage key={m.id} message={m} onShowSources={onShowSources} />
          }
          return (
            <AiShell key={m.id}>
              <div className="error-box">
                <span>⚠ {m.text}</span>
                <button type="button" className="btn btn-small" onClick={() => onRetry(m)}>
                  Retry
                </button>
              </div>
            </AiShell>
          )
        })}

        {busy && (
          <AiShell>
            <div className="thinking">
              <span className="dots">
                <span />
                <span />
                <span />
              </span>
              Thinking…
            </div>
          </AiShell>
        )}
      </div>
    </div>
  )
}

export function AiShell({ children }) {
  return (
    <div className="msg msg-ai">
      <div className="avatar">R</div>
      <div className="body">{children}</div>
    </div>
  )
}

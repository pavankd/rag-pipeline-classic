import { useEffect, useRef, useState } from 'react'

// Input box: Enter sends, Shift+Enter adds a newline, grows with content, locked while busy.
export default function Composer({ busy, onSend }) {
  const [text, setText] = useState('')
  const inputRef = useRef(null)

  // Auto-grow the textarea up to 180px
  useEffect(() => {
    const el = inputRef.current
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 180) + 'px'
  }, [text])

  // Re-focus the input when a response finishes
  useEffect(() => {
    if (!busy) inputRef.current?.focus()
  }, [busy])

  const submit = (e) => {
    e?.preventDefault()
    if (busy || !text.trim()) return
    onSend(text)
    setText('')
  }

  return (
    <form className="composer" onSubmit={submit}>
      <div className="composer-box">
        <textarea
          ref={inputRef}
          rows={1}
          placeholder="Ask a question about your documents…"
          value={text}
          disabled={busy}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e)
          }}
        />
        <button className="send-btn" type="submit" title="Send (Enter)" aria-label="Send" disabled={busy || !text.trim()}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M4 12l16-8-6 16-2.5-6.5L4 12z" fill="currentColor" />
          </svg>
        </button>
      </div>
      <div className="composer-hint">Enter to send · Shift+Enter for a new line</div>
    </form>
  )
}

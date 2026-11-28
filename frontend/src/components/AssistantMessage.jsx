import { useMemo, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { AiShell } from './ChatMessages'
import SourcesPanel from './SourcesPanel'
import { pageLabel } from '../utils'

// Turn "[3]" citations into markdown links "[3](#cite-3)" so the `a` renderer below can show them as chips.
// Only numbers that match a returned source are converted; code spans/blocks are left alone.
function linkCitations(answer, sourceCount) {
  return answer
    .split(/(```[\s\S]*?```|`[^`]*`)/g)
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part.replace(/\[(\d+)\](?!\()/g, (m, n) => (Number(n) >= 1 && Number(n) <= sourceCount ? `[${n}](#cite-${n})` : m)),
    )
    .join('')
}

export default function AssistantMessage({ message, onShowSources }) {
  const { answer, sources } = message
  const [activeTab, setActiveTab] = useState('used')
  const [flash, setFlash] = useState(null) // source number currently highlighted
  const panelRef = useRef(null)

  const markdown = useMemo(() => linkCitations(answer, sources.length), [answer, sources.length])

  // Clicking a citation chip: show sources, switch to "used" tab, scroll to and highlight that card
  const openCitation = (num) => {
    onShowSources()
    setActiveTab('used')
    setFlash(num)
    setTimeout(() => setFlash(null), 1600)
    requestAnimationFrame(() =>
      panelRef.current?.querySelector(`[data-num="${num}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }),
    )
  }

  const components = {
    a({ href, children }) {
      const m = href?.match(/^#cite-(\d+)$/)
      if (m) {
        const src = sources[Number(m[1]) - 1]
        return (
          <button
            type="button"
            className="cite"
            title={`${src.source}${src.pages ? ' · ' + pageLabel(src.pages) : ''}`}
            onClick={() => openCitation(Number(m[1]))}
          >
            {m[1]}
          </button>
        )
      }
      return (
        <a href={href} target="_blank" rel="noreferrer">
          {children}
        </a>
      )
    },
  }

  return (
    <AiShell>
      <div className="answer">
        <Markdown remarkPlugins={[remarkGfm]} components={components}>
          {markdown}
        </Markdown>
      </div>
      {sources.length > 0 && (
        <SourcesPanel ref={panelRef} message={message} activeTab={activeTab} onTabChange={setActiveTab} flash={flash} />
      )}
    </AiShell>
  )
}

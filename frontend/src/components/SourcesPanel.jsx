import { useMemo } from 'react'
import { pageLabel } from '../utils'

// Sources shown below an answer, in three tabs:
//   used      - chunks sent to the LLM (numbers match the [n] citations)
//   retrieved - raw vector-search results
//   reranked  - same candidates reordered by the reranker, with movement vs. retrieval rank
export default function SourcesPanel({ ref, message, activeTab, onTabChange, flash }) {
  const { answer, sources, retrieved, reranked } = message

  const cited = useMemo(() => new Set([...answer.matchAll(/\[(\d+)\]/g)].map((x) => Number(x[1]))), [answer])
  const retrievedRank = useMemo(() => new Map((retrieved || []).map((s, i) => [s.id, i + 1])), [retrieved])

  const tabs = [
    { key: 'used', label: 'Sources used', items: sources, desc: 'Chunks sent to the model. Numbers match the citations in the answer.' },
  ]
  if (retrieved) {
    tabs.push({ key: 'retrieved', label: 'Retrieved', items: retrieved, desc: 'Vector search results, ordered by embedding similarity.' })
  }
  if (reranked) {
    tabs.push({
      key: 'reranked',
      label: 'Reranked',
      items: reranked,
      desc: 'Same candidates reordered by the reranker. Badges show movement from the retrieval rank.',
    })
  }
  const tab = tabs.find((t) => t.key === activeTab) || tabs[0]

  return (
    <div className="sources" ref={ref}>
      <div className="sources-tabs" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={t.key === tab.key}
            className={`tab ${t.key === tab.key ? 'active' : ''}`}
            onClick={() => onTabChange(t.key)}
          >
            {t.label}
            <span className="count">{t.items.length}</span>
          </button>
        ))}
      </div>
      <div className="tab-desc">{tab.desc}</div>
      <ol className="source-list">
        {tab.items.map((s, i) => (
          <SourceCard
            key={s.id}
            source={s}
            num={i + 1}
            badge={badgeFor(tab.key, s, i + 1, cited, retrievedRank)}
            flash={tab.key === 'used' && flash === i + 1}
          />
        ))}
      </ol>
    </div>
  )
}

function badgeFor(tabKey, s, num, cited, retrievedRank) {
  if (tabKey === 'used') return cited.has(num) ? <span className="source-cited">✓ cited</span> : null
  if (tabKey !== 'reranked') return null

  const was = retrievedRank.get(s.id)
  if (!was) return <span className="source-move new">new</span>
  if (was > num) return <span className="source-move up">▲ from #{was}</span>
  if (was < num) return <span className="source-move down">▼ from #{was}</span>
  return <span className="source-move">= #{was}</span>
}

function SourceCard({ source, num, badge, flash }) {
  return (
    <li className={`source-card ${flash ? 'flash' : ''}`} data-num={num}>
      <div className="source-head">
        <span className="source-num">{num}</span>
        <span className="source-file">{source.source}</span>
        {source.pages && <span className="source-page">{pageLabel(source.pages)}</span>}
        {badge}
        <span className="source-score" title="Relevance score">
          {Number(source.score).toFixed(3)}
        </span>
      </div>
      <p className="source-text">{source.chunk_text}</p>
    </li>
  )
}

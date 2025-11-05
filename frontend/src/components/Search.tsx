import { useState, useEffect, useCallback } from 'react'
import { search, SearchResult } from '../api'
import './Search.css'

const STORAGE_KEY = 'notes-search-cache'

function highlight(text: string, query: string) {
  if (!query.trim()) return text
  const words = query.toLowerCase().split(/\s+/)
  const regex = new RegExp(`(${words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi')
  return text.split(regex).map((part, i) =>
    words.includes(part.toLowerCase()) ? <mark key={i}>{part}</mark> : part
  )
}

export default function Search() {
  const cached = (() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
    } catch { return null }
  })()

  const [query, setQuery] = useState(cached?.query || '')
  const [filetype, setFiletype] = useState(cached?.filetype || '')
  const [tag, setTag] = useState(cached?.tag || '')
  const [mode, setMode] = useState(cached?.mode || 'semantic')
  const [results, setResults] = useState<SearchResult[]>(cached?.results || [])
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState(0)
  const [expanded, setExpanded] = useState<number | null>(null)

  useEffect(() => {
    if (!query.trim()) {
      setResults([])
      return
    }

    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await search(query, filetype || undefined, tag || undefined, mode)
        setResults(res)
        setSelected(0)
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ query, filetype, tag, mode, results: res }))
      } catch (e) {
        console.error(e)
      }
      setLoading(false)
    }, 250)

    return () => clearTimeout(timer)
  }, [query, filetype, tag, mode])

  const toggle = useCallback((i: number) => setExpanded(e => e === i ? null : i), [])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!results.length) return
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelected(s => Math.min(s + 1, results.length - 1))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelected(s => Math.max(s - 1, 0))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        toggle(selected)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [results.length, selected, toggle])

  const renderSnippet = (r: SearchResult, i: number) => {
    const text = i === expanded ? r.full_text : r.snippet
    // only highlight for tfidf since semantic matches meaning, not exact words
    if (mode === 'tfidf') {
      return highlight(text, query)
    }
    return text
  }

  return (
    <div className="search">
      <input
        type="text"
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder="search..."
        autoFocus
      />

      <div className="filters">
        <div className="mode-toggle">
          <button
            className={mode === 'semantic' ? 'active' : ''}
            onClick={() => setMode('semantic')}
            title="matches by meaning"
          >
            semantic
          </button>
          <button
            className={mode === 'tfidf' ? 'active' : ''}
            onClick={() => setMode('tfidf')}
            title="matches exact words"
          >
            tf-idf
          </button>
        </div>
        <select value={filetype} onChange={e => setFiletype(e.target.value)}>
          <option value="">all files</option>
          <option value="pdf">pdf</option>
          <option value="md">markdown</option>
        </select>
        <input
          type="text"
          value={tag}
          onChange={e => setTag(e.target.value)}
          placeholder="tag"
        />
      </div>

      <p className="mode-hint">
        {mode === 'semantic' ? 'matching by meaning' : 'matching exact words'}
      </p>

      {loading && <p className="status">searching...</p>}
      {!loading && query && results.length === 0 && <p className="status">no results</p>}

      <div className="results">
        {results.map((r, i) => (
          <div
            key={r.chunk_id}
            className={`result ${i === selected ? 'selected' : ''} ${i === expanded ? 'expanded' : ''}`}
            onClick={() => toggle(i)}
            onMouseEnter={() => setSelected(i)}
          >
            <div className="result-header">
              <span className="filename">
                {r.filename}
                <span className="filetype">.{r.filetype}</span>
              </span>
              <span className="score">{(r.score * 100).toFixed(0)}%</span>
            </div>
            {r.tags.length > 0 && (
              <div className="result-tags">
                {r.tags.map(t => <span key={t}>{t}</span>)}
              </div>
            )}
            <div className="snippet">
              {renderSnippet(r, i)}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

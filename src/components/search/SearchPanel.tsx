import React, { useState, useRef } from 'react'
import { useAppStore } from '../../store/app-store'

export const SearchPanel: React.FC = () => {
  const {
    searchQuery,
    searchParticipant,
    searchType,
    searchResults,
    activeSearchIndex,
    participants,
    setSearch,
    setActiveSearchIndex,
    jumpTo,
    closeSearch,
  } = useAppStore()

  const [localQuery, setLocalQuery] = useState(searchQuery)
  const [localParticipant, setLocalParticipant] = useState(searchParticipant)
  const [localType, setLocalType] = useState(searchType)
  const inputRef = useRef<HTMLInputElement>(null)

  const TYPES = [
    { value: '', label: 'Todos' },
    { value: 'text', label: 'Texto' },
    { value: 'image', label: 'Imágenes' },
    { value: 'video', label: 'Videos' },
    { value: 'audio', label: 'Audios' },
    { value: 'voice_note', label: 'Notas de voz' },
    { value: 'document', label: 'Docs' },
    { value: 'system', label: 'Eventos' },
  ]

  function doSearch(q: string, p: string, t: string) {
    setSearch(q, p, t)
  }

  function handleQueryChange(e: React.ChangeEvent<HTMLInputElement>) {
    const v = e.target.value
    setLocalQuery(v)
    doSearch(v, localParticipant, localType)
  }

  function handleParticipantChange(p: string) {
    const next = p === localParticipant ? '' : p
    setLocalParticipant(next)
    doSearch(localQuery, next, localType)
  }

  function handleTypeChange(t: string) {
    const next = t === localType ? '' : t
    setLocalType(next)
    doSearch(localQuery, localParticipant, next)
  }

  function navigateResult(dir: 1 | -1) {
    const next = activeSearchIndex + dir
    if (next < 0 || next >= searchResults.length) return
    setActiveSearchIndex(next)
    const result = searchResults[next]
    if (result.renderIndex >= 0) jumpTo(result.renderIndex)
  }

  function goToResult(i: number) {
    setActiveSearchIndex(i)
    const result = searchResults[i]
    if (result.renderIndex >= 0) {
      jumpTo(result.renderIndex)
      closeSearch()
    }
  }

  function highlightMatch(text: string, start: number, end: number): React.ReactNode {
    if (start < 0) return text
    return (
      <>
        {text.slice(0, start)}
        <mark className="search-result-match">{text.slice(start, end)}</mark>
        {text.slice(end)}
      </>
    )
  }

  function formatTime(d: Date): string {
    return d.toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' })
  }

  return (
    <div className="search-overlay" role="search" aria-label="Buscar en la conversación">
      {/* Search bar */}
      <div className="search-bar">
        <button className="icon-btn" onClick={closeSearch} aria-label="Cerrar búsqueda">✕</button>
        <input
          ref={inputRef}
          autoFocus
          className="search-input"
          placeholder="Buscar en el chat..."
          value={localQuery}
          onChange={handleQueryChange}
          aria-label="Texto a buscar"
        />
        {searchResults.length > 0 && (
          <>
            <button className="icon-btn" onClick={() => navigateResult(-1)} aria-label="Anterior resultado" disabled={activeSearchIndex === 0}>↑</button>
            <button className="icon-btn" onClick={() => navigateResult(1)} aria-label="Siguiente resultado" disabled={activeSearchIndex >= searchResults.length - 1}>↓</button>
          </>
        )}
      </div>

      {/* Participant filters */}
      {participants.length > 1 && (
        <div className="search-filters" aria-label="Filtrar por participante">
          <span style={{ fontSize: 12, color: 'var(--text-secondary)', alignSelf: 'center' }}>Por:</span>
          {participants.map(p => (
            <button
              key={p}
              className={`filter-btn ${localParticipant === p ? 'active' : ''}`}
              onClick={() => handleParticipantChange(p)}
              aria-pressed={localParticipant === p}
            >
              {p}
            </button>
          ))}
        </div>
      )}

      {/* Type filters */}
      <div className="search-filters" aria-label="Filtrar por tipo de contenido">
        <span style={{ fontSize: 12, color: 'var(--text-secondary)', alignSelf: 'center' }}>Tipo:</span>
        {TYPES.map(t => (
          <button
            key={t.value}
            className={`filter-btn ${localType === t.value ? 'active' : ''}`}
            onClick={() => handleTypeChange(t.value)}
            aria-pressed={localType === t.value}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Result count */}
      {(localQuery || localParticipant || localType) && (
        <div className="search-count" role="status" aria-live="polite">
          {searchResults.length === 0
            ? 'Sin resultados'
            : `${activeSearchIndex + 1} / ${searchResults.length} resultado${searchResults.length !== 1 ? 's' : ''}`}
        </div>
      )}

      {/* Results */}
      <ul className="search-results" role="list" aria-label="Resultados de búsqueda">
        {searchResults.map((result, i) => (
          <li
            key={`${result.messageIndex}-${i}`}
            className="search-result-item"
            role="button"
            tabIndex={0}
            aria-label={`Mensaje de ${result.sender ?? 'sistema'}, ${formatTime(result.timestamp)}`}
            aria-selected={i === activeSearchIndex}
            onClick={() => goToResult(i)}
            onKeyDown={e => { if (e.key === 'Enter') goToResult(i) }}
            style={{ background: i === activeSearchIndex ? 'var(--accent-light)' : undefined }}
          >
            <div className="search-result-meta">
              <span className="search-result-sender">{result.sender ?? '📢 Sistema'}</span>
              <span className="search-result-time">{formatTime(result.timestamp)}</span>
            </div>
            <div className="search-result-text">
              {highlightMatch(result.snippet, result.matchStart, result.matchEnd)}
            </div>
          </li>
        ))}
      </ul>

      {searchResults.length === 0 && !localQuery && !localParticipant && !localType && (
        <div className="empty-state">
          <div className="empty-icon">🔍</div>
          <div className="empty-label">Busca en la conversación</div>
          <div className="empty-hint">Escribe texto, filtra por participante o tipo de mensaje</div>
        </div>
      )}
    </div>
  )
}

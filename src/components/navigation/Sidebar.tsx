import React from 'react'
import type { ConversationMeta, ParticipantColor } from '../../types'
import { useAppStore } from '../../store/app-store'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { TimelineMark } from '../../lib/chronology/engine'

interface SidebarProps {
  meta: ConversationMeta | null
  participantColors: ParticipantColor[]
  timelineMarks: TimelineMark[]
  onNewChat: () => void
}

export const Sidebar: React.FC<SidebarProps> = ({
  meta,
  participantColors,
  timelineMarks,
  onNewChat,
}) => {
  const { jumpTo, openSearch } = useAppStore()

  function formatDateShort(d: Date | null): string {
    if (!d) return '—'
    return format(d, "d 'de' MMM yyyy", { locale: es })
  }

  return (
    <aside className="app-sidebar" aria-label="Panel lateral">
      {/* Header */}
      <div className="chat-header" style={{ borderBottom: '1px solid var(--border)' }}>
        <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--accent)', flex: 1 }}>
          ConversationExport
        </div>
        <button
          className="icon-btn"
          onClick={onNewChat}
          title="Cargar nuevo chat"
          aria-label="Cargar nuevo chat"
        >
          ＋
        </button>
      </div>

      {/* Search button */}
      <div className="sidebar-section">
        <button
          onClick={openSearch}
          className="upload-btn"
          style={{ width: '100%', justifyContent: 'center', padding: '9px 16px', fontSize: 13 }}
          aria-label="Buscar en la conversación"
        >
          🔍 Buscar en el chat
        </button>
      </div>

      {/* Stats */}
      {meta && (
        <div className="sidebar-section">
          <div className="sidebar-title">Información</div>
          <div className="stat-row">
            <span className="stat-label">Mensajes</span>
            <span className="stat-value">{meta.messageCount.toLocaleString('es')}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Inicio</span>
            <span className="stat-value">{formatDateShort(meta.startDate)}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Fin</span>
            <span className="stat-value">{formatDateShort(meta.endDate)}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Con archivos</span>
            <span className="stat-value">{meta.hasMedia ? 'Sí' : 'Solo texto'}</span>
          </div>
        </div>
      )}

      {/* Participants */}
      {participantColors.length > 0 && (
        <div className="sidebar-section">
          <div className="sidebar-title">Participantes</div>
          {participantColors.map(pc => (
            <div key={pc.name} className="participant-chip">
              <div className="participant-dot" style={{ background: pc.color }} />
              <span className="participant-name">{pc.name}</span>
              {!pc.isLeft && (
                <span style={{ fontSize: 11, color: 'var(--text-secondary)', marginLeft: 'auto' }}>Tú</span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Timeline */}
      {timelineMarks.length > 0 && (
        <div className="sidebar-section" style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div className="sidebar-title">Línea de tiempo</div>
          <nav className="timeline-strip" aria-label="Navegación por fecha">
            {timelineMarks.map(mark => (
              <button
                key={mark.dateKey}
                className="timeline-item"
                onClick={() => jumpTo(mark.renderIndex)}
                aria-label={`Ir a ${mark.label}`}
              >
                {mark.label}
              </button>
            ))}
          </nav>
        </div>
      )}
    </aside>
  )
}

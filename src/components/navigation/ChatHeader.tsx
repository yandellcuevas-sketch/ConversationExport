import React from 'react'
import type { ConversationMeta } from '../../types'
import { useAppStore } from '../../store/app-store'

interface ChatHeaderProps {
  meta: ConversationMeta | null
  onBack: () => void
  onShowSidebar?: () => void
}

export const ChatHeader: React.FC<ChatHeaderProps> = ({ meta, onBack, onShowSidebar }) => {
  const { openSearch, jumpTo, renderItems, messages } = useAppStore()
  const participantCount = meta?.participants?.length ?? 0
  const name = meta?.name ?? 'Conversación'
  const initial = name.charAt(0).toUpperCase()

  const subtext = meta
    ? `${(meta.messageCount ?? 0).toLocaleString('es')} mensajes · ${participantCount} participante${participantCount !== 1 ? 's' : ''}`
    : ''

  function scrollToTop() {
    jumpTo(0)
  }

  function scrollToBottom() {
    jumpTo(renderItems.length - 1)
  }

  return (
    <header className="chat-header" role="banner" aria-label="Información del chat">
      {/* Back button (mobile) */}
      <button
        className="icon-btn"
        onClick={onBack}
        aria-label="Volver"
        style={{ fontSize: 22 }}
      >
        ←
      </button>

      {/* Avatar */}
      <button
        className="chat-header-avatar"
        onClick={onShowSidebar}
        aria-label="Ver información del chat"
        title="Ver detalles"
        style={{ background: 'var(--accent)', cursor: onShowSidebar ? 'pointer' : 'default' }}
      >
        {initial}
      </button>

      {/* Info */}
      <div className="chat-header-info">
        <div className="chat-header-name">{name}</div>
        {subtext && <div className="chat-header-sub">{subtext}</div>}
      </div>

      {/* Actions */}
      <div className="chat-header-actions">
        <button
          className="icon-btn"
          onClick={scrollToTop}
          aria-label="Ir al inicio de la conversación"
          title="Inicio"
        >
          ⤒
        </button>
        <button
          className="icon-btn"
          onClick={scrollToBottom}
          aria-label="Ir al final de la conversación"
          title="Final"
        >
          ⤓
        </button>
        <button
          className="icon-btn"
          onClick={openSearch}
          aria-label="Buscar en la conversación"
          title="Buscar"
        >
          🔍
        </button>
      </div>
    </header>
  )
}

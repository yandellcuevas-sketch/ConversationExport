import React, { useState, useEffect } from 'react'
import { useAppStore } from '../store/app-store'
import { ConversationView } from '../components/conversation/ConversationView'
import { ChatHeader } from '../components/navigation/ChatHeader'
import { Sidebar } from '../components/navigation/Sidebar'
import { SearchPanel } from '../components/search/SearchPanel'
import { deleteConversation } from '../lib/storage/db'
import type { ConversationMeta } from '../types'

// Image lightbox
const Lightbox: React.FC<{ url: string | null; onClose: () => void }> = ({ url, onClose }) => {
  if (!url) return null
  return (
    <div
      className="lightbox-overlay"
      role="dialog"
      aria-modal
      aria-label="Vista de imagen ampliada"
      onClick={onClose}
    >
      <button className="lightbox-close" onClick={onClose} aria-label="Cerrar imagen">✕</button>
      <img
        src={url}
        className="lightbox-img"
        alt="Imagen ampliada"
        onClick={e => e.stopPropagation()}
      />
    </div>
  )
}

export const ConversationPage: React.FC = () => {
  const {
    renderItems,
    messages,
    participantColors,
    selfParticipant,
    timelineMarks,
    currentConversationId,
    conversations,
    isSearchOpen,
    navigateTo,
    clearConversation,
    setConversations,
  } = useAppStore()

  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [sidebarVisible, setSidebarVisible] = useState(false)
  const [isMobile, setIsMobile] = useState(window.innerWidth < 769)

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 769)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const meta: ConversationMeta | null =
    conversations.find(c => c.id === currentConversationId) ??
    (messages.length > 0
      ? {
          id: currentConversationId ?? 'tmp',
          name: participantColors.length >= 2
            ? `${participantColors[0].name} & ${participantColors[1].name}`
            : participantColors[0]?.name ?? 'Conversación',
          participants: participantColors.map(p => p.name),
          messageCount: messages.length,
          startDate: messages[0]?.timestamp ?? null,
          endDate: messages[messages.length - 1]?.timestamp ?? null,
          createdAt: new Date(),
          hasMedia: messages.some(m => m.mediaObjectUrl !== null),
        }
      : null)

  async function handleDelete() {
    if (!currentConversationId) return
    const confirmed = window.confirm(
      '¿Estás seguro de que quieres eliminar esta conversación? Esta acción no se puede deshacer.'
    )
    if (!confirmed) return

    try {
      await deleteConversation(currentConversationId)
      setConversations(conversations.filter(c => c.id !== currentConversationId))
    } catch {
      // ignore storage errors
    }

    clearConversation()
    navigateTo('home')
  }

  function handleBack() {
    clearConversation()
    navigateTo('home')
  }

  if (messages.length === 0) {
    return (
      <div className="upload-page">
        <div className="empty-state">
          <div className="empty-icon">💬</div>
          <div className="empty-label">No hay conversación cargada</div>
          <div className="empty-hint">Vuelve al inicio para subir tu archivo.</div>
          <button className="upload-btn" style={{ marginTop: 20 }} onClick={handleBack}>
            ← Volver al inicio
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="app-layout">
      {/* Desktop sidebar */}
      {!isMobile && (
        <Sidebar
          meta={meta}
          participantColors={participantColors}
          timelineMarks={timelineMarks}
          onNewChat={handleBack}
        />
      )}

      {/* Mobile sidebar overlay */}
      {isMobile && sidebarVisible && (
        <div
          className="app-sidebar mobile-visible"
          style={{ zIndex: 200 }}
        >
          <Sidebar
            meta={meta}
            participantColors={participantColors}
            timelineMarks={timelineMarks}
            onNewChat={handleBack}
          />
          <button
            className="icon-btn"
            style={{ position: 'absolute', top: 16, right: 16 }}
            onClick={() => setSidebarVisible(false)}
            aria-label="Cerrar panel"
          >
            ✕
          </button>

          {/* Delete conversation */}
          <div className="data-manager">
            <button className="danger-btn" onClick={handleDelete} aria-label="Eliminar conversación y datos locales">
              🗑️ Eliminar conversación y datos
            </button>
          </div>
        </div>
      )}

      {/* Main conversation area */}
      <main className="app-main" role="main">
        <ChatHeader
          meta={meta}
          onBack={handleBack}
          onShowSidebar={isMobile ? () => setSidebarVisible(true) : undefined}
        />

        {/* Search overlay */}
        <div style={{ position: 'relative', flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          {isSearchOpen && (
            <SearchPanel />
          )}

          <ConversationView
            renderItems={renderItems}
            participantColors={participantColors}
            selfParticipant={selfParticipant}
            onImageClick={(url) => setLightboxUrl(url)}
          />
        </div>

        {/* Desktop delete button in a bottom strip */}
        {!isMobile && (
          <div style={{ padding: '6px 12px', background: 'var(--bg-header)', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end' }}>
            <button
              className="danger-btn"
              style={{ width: 'auto', padding: '5px 14px', fontSize: 12 }}
              onClick={handleDelete}
              aria-label="Eliminar conversación"
            >
              🗑️ Eliminar datos
            </button>
          </div>
        )}
      </main>

      {/* Image lightbox */}
      <Lightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} />
    </div>
  )
}

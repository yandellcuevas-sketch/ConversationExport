import React, { useRef, useState } from 'react'
import { useAppStore } from '../store/app-store'
import { parseWhatsAppExport } from '../lib/parser/whatsapp-parser'
import { processTxtFile, processZipFile } from '../lib/parser/zip-processor'
import { saveConversation, saveMessages } from '../lib/storage/db'
import type { ConversationMeta } from '../types'

export const UploadPage: React.FC = () => {
  const {
    setMessages, setLoading, setError, setConversations,
    navigateTo, setCurrentConversation, conversations,
    error, isLoading, loadingProgress, loadingStage,
  } = useAppStore()

  const fileRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const [selfCandidate, setSelfCandidate] = useState<string[] | null>(null)
  const [pendingData, setPendingData] = useState<{
    messages: ReturnType<typeof parseWhatsAppExport>
    mediaMap: Map<string, string>
    meta: ConversationMeta
  } | null>(null)

  async function handleFile(file: File) {
    setError(null)
    setLoading(true, 0, 'Leyendo archivo...')

    try {
      let txtContent = ''
      let mediaMap = new Map<string, string>()

      const isZip = file.name.toLowerCase().endsWith('.zip')

      if (isZip) {
        setLoading(true, 5, 'Descomprimiendo archivo ZIP...')
        const zipResult = await processZipFile(file, (pct) => {
          setLoading(true, pct, 'Extrayendo archivos multimedia...')
        })

        if (zipResult.error || !zipResult.txtContent) {
          setError(zipResult.error ?? 'No se encontró un archivo .txt de WhatsApp en el ZIP.')
          setLoading(false)
          return
        }

        txtContent = zipResult.txtContent
        mediaMap = zipResult.mediaMap
        setLoading(true, 65, 'Procesando conversación...')
      } else if (file.name.toLowerCase().endsWith('.txt')) {
        const txtResult = await processTxtFile(file)
        if (txtResult.error) { setError(txtResult.error); setLoading(false); return }
        txtContent = txtResult.txtContent
        setLoading(true, 30, 'Procesando conversación...')
      } else {
        setError('Por favor sube un archivo .txt o .zip exportado de WhatsApp.')
        setLoading(false)
        return
      }

      if (!txtContent.trim()) {
        setError('El archivo de texto está vacío.')
        setLoading(false)
        return
      }

      setLoading(true, 70, 'Interpretando mensajes...')
      const parsed = parseWhatsAppExport(txtContent, mediaMap)

      if (parsed.messages.length === 0) {
        setError('No se encontraron mensajes. Verifica que el archivo sea una exportación válida de WhatsApp.')
        setLoading(false)
        return
      }

      setLoading(true, 80, 'Preparando vista...')

      // Build name from participants
      const chatName = parsed.participants.length > 0
        ? parsed.participants.slice(0, 2).join(' & ')
        : 'Conversación'

      const id = `conv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`

      const meta: ConversationMeta = {
        id,
        name: chatName,
        participants: parsed.participants,
        messageCount: parsed.messages.length,
        startDate: parsed.startDate,
        endDate: parsed.endDate,
        createdAt: new Date(),
        hasMedia: mediaMap.size > 0,
      }

      // Save to IndexedDB
      setLoading(true, 85, 'Guardando conversación localmente...')
      try {
        await saveConversation(meta)
        await saveMessages(id, parsed.messages, (pct) => {
          setLoading(true, 85 + Math.round(pct * 0.1), 'Indexando mensajes...')
        })
        setConversations([...conversations, meta])
      } catch {
        // Storage may fail (quota), continue anyway with in-memory
      }

      setLoading(true, 98, 'Listo...')

      // Ask who is "self" if there are exactly 2 participants (typical 1:1 chat)
      if (parsed.participants.length === 2) {
        setPendingData({ messages: parsed, mediaMap, meta })
        setSelfCandidate(parsed.participants)
        setLoading(false)
        return
      }

      // For group chats, proceed directly
      setMessages(parsed.messages, mediaMap)
      setCurrentConversation(id)
      setLoading(false)
      navigateTo('conversation')

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado al procesar el archivo.')
      setLoading(false)
    }
  }

  function confirmSelf(name: string | null) {
    if (!pendingData) return
    const { setSelfParticipant } = useAppStore.getState()
    setSelfParticipant(name)
    setMessages(pendingData.messages.messages, pendingData.mediaMap)
    setCurrentConversation(pendingData.meta.id)
    setPendingData(null)
    setSelfCandidate(null)
    navigateTo('conversation')
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) handleFile(file)
  }

  function handleFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (file) handleFile(file)
  }

  // ─── Self selector ─────────────────────────────────────────────────────────

  if (selfCandidate && pendingData) {
    const [selectedSelf, setSelectedSelf] = React.useState<string | null>(null)

    return (
      <div className="upload-page">
        <div className="self-selector" role="dialog" aria-label="Seleccionar tu nombre">
          <div className="self-selector-title">¿Cuál eres tú?</div>
          <div className="self-selector-hint">
            Selecciona tu nombre para mostrar tus mensajes a la derecha (en verde), como en WhatsApp.
          </div>
          <div className="self-selector-list" role="radiogroup">
            {selfCandidate.map(name => (
              <div
                key={name}
                className={`self-option ${selectedSelf === name ? 'selected' : ''}`}
                role="radio"
                aria-checked={selectedSelf === name}
                tabIndex={0}
                onClick={() => setSelectedSelf(name)}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') setSelectedSelf(name) }}
              >
                <span>👤</span> {name}
              </div>
            ))}
          </div>
          <button
            className="self-confirm"
            onClick={() => confirmSelf(selectedSelf)}
            disabled={!selectedSelf}
          >
            Continuar
          </button>
          <div
            className="self-skip"
            role="button"
            tabIndex={0}
            onClick={() => confirmSelf(null)}
            onKeyDown={e => { if (e.key === 'Enter') confirmSelf(null) }}
          >
            Omitir — ver sin distinción de lado
          </div>
        </div>
      </div>
    )
  }

  // ─── Loading state ─────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="upload-page">
        <div className="progress-card" role="status" aria-live="polite" aria-label="Procesando archivo">
          <div className="progress-label">Procesando tu chat...</div>
          <div className="progress-stage">{loadingStage}</div>
          <div className="progress-bar-track">
            <div className="progress-bar-fill" style={{ width: `${loadingProgress}%` }} />
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 8 }}>
            {loadingProgress}%
          </div>
        </div>
      </div>
    )
  }

  // ─── Main upload UI ────────────────────────────────────────────────────────

  return (
    <div className="upload-page">
      <div className="upload-logo" role="img" aria-label="Chat">💬</div>
      <h1 className="upload-title">ConversationExport</h1>
      <p className="upload-subtitle">
        Sube tu exportación de WhatsApp y revive la conversación exactamente como fue enviada.
      </p>

      {/* Upload zone */}
      <div
        className={`upload-zone ${dragOver ? 'drag-over' : ''}`}
        role="button"
        tabIndex={0}
        aria-label="Zona de carga de archivo. Haz clic o arrastra un archivo .txt o .zip"
        onDragOver={e => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') fileRef.current?.click() }}
      >
        <div className="upload-zone-icon" role="img" aria-hidden>📁</div>
        <div className="upload-zone-label">Arrastra aquí tu exportación</div>
        <div className="upload-zone-hint">o haz clic para seleccionar el archivo</div>
        <button
          className="upload-btn"
          onClick={e => { e.stopPropagation(); fileRef.current?.click() }}
          aria-label="Seleccionar archivo de WhatsApp"
        >
          📎 Seleccionar archivo
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".txt,.zip"
          className="hidden"
          onChange={handleFileInput}
          aria-label="Archivo de exportación de WhatsApp"
        />
      </div>

      {/* Error */}
      {error && (
        <div className="error-card" role="alert" aria-live="assertive">
          ⚠️ {error}
        </div>
      )}

      {/* Previous conversations */}
      {conversations.length > 0 && (
        <div style={{ width: '100%', maxWidth: 480, marginTop: 24 }}>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 8, textAlign: 'center' }}>
            Conversaciones guardadas
          </div>
          {conversations.map(conv => (
            <div
              key={conv.id}
              className="conv-item"
              style={{ borderRadius: 8, border: '1px solid var(--border)', background: 'var(--bg-panel)', cursor: 'pointer' }}
              role="button"
              tabIndex={0}
              aria-label={`Abrir ${conv.name}`}
              onClick={async () => {
                const { loadMessages } = await import('../lib/storage/db')
                const msgs = await loadMessages(conv.id)
                if (msgs.length > 0) {
                  setMessages(msgs, new Map())
                  setCurrentConversation(conv.id)
                  navigateTo('conversation')
                }
              }}
              onKeyDown={async e => {
                if (e.key === 'Enter') {
                  const { loadMessages } = await import('../lib/storage/db')
                  const msgs = await loadMessages(conv.id)
                  if (msgs.length > 0) {
                    setMessages(msgs, new Map())
                    setCurrentConversation(conv.id)
                    navigateTo('conversation')
                  }
                }
              }}
            >
              <div className="conv-item-avatar">{conv.name.charAt(0).toUpperCase()}</div>
              <div className="conv-item-info">
                <div className="conv-item-name">{conv.name}</div>
                <div className="conv-item-sub">
                  {conv.messageCount.toLocaleString('es')} mensajes · {conv.startDate ? new Date(conv.startDate).getFullYear() : ''}
                </div>
              </div>
              <div className="conv-item-badge">{conv.hasMedia ? '📎' : '💬'}</div>
            </div>
          ))}
        </div>
      )}

      {/* Privacy notice */}
      <div className="privacy-note" role="note">
        <strong>🔒 Tu privacidad está protegida.</strong> Todo se procesa localmente en tu dispositivo.
        Ningún mensaje se envía a servidores. No se utilizan APIs externas. Puedes borrar todo desde la conversación.
      </div>
    </div>
  )
}

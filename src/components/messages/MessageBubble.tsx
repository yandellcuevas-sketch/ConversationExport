import React, { useState } from 'react'
import type { ParsedMessage } from '../../types'
import { MediaMarker } from './MediaMarker'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

interface MessageBubbleProps {
  message: ParsedMessage
  isGroupStart: boolean
  isGroupEnd: boolean
  showSenderLabel: boolean
  senderColor: string
  isSelf: boolean
  avatarLetter: string
  avatarColor: string
  onImageClick?: (url: string) => void
  onJumpToQuote?: (id: string) => void
}

// ─── Media Renderers ──────────────────────────────────────────────────────────

function renderImage(msg: ParsedMessage, onClick: (url: string) => void) {
  if (!msg.mediaObjectUrl) return <MediaMarker message={msg} />
  return (
    <img
      src={msg.mediaObjectUrl}
      alt={msg.mediaFilename ?? 'imagen'}
      className="msg-media-img"
      onClick={() => onClick(msg.mediaObjectUrl!)}
      loading="lazy"
    />
  )
}

function renderSticker(msg: ParsedMessage) {
  if (!msg.mediaObjectUrl) return <MediaMarker message={msg} />
  return (
    <img
      src={msg.mediaObjectUrl}
      alt="sticker"
      className="msg-sticker"
      loading="lazy"
    />
  )
}

function renderVideo(msg: ParsedMessage) {
  if (!msg.mediaObjectUrl) return <MediaMarker message={msg} />
  return (
    <video
      src={msg.mediaObjectUrl}
      className="msg-media-video"
      controls
      preload="metadata"
    />
  )
}

function renderAudio(msg: ParsedMessage) {
  if (!msg.mediaObjectUrl) return <MediaMarker message={msg} />
  return (
    <div className="msg-audio-player">
      <span role="img" aria-label="audio">{msg.type === 'voice_note' ? '🎤' : '🎵'}</span>
      <audio controls src={msg.mediaObjectUrl} preload="metadata" />
    </div>
  )
}

function renderDocument(msg: ParsedMessage) {
  const name = msg.mediaFilename ?? 'Documento'
  const ext = name.split('.').pop()?.toUpperCase() ?? 'DOC'
  const icon = ext === 'PDF' ? '📕' : ['XLS','XLSX'].includes(ext) ? '📗' : ['PPT','PPTX'].includes(ext) ? '📙' : '📄'

  return (
    <div className="msg-document">
      <div className="msg-document-icon">{icon}</div>
      <div className="msg-document-info">
        <div className="msg-document-name">{name}</div>
        <div className="msg-document-size">{ext}</div>
      </div>
      {msg.mediaObjectUrl && (
        <a href={msg.mediaObjectUrl} download={name} title="Descargar">
          <button className="icon-btn" style={{ color: 'var(--accent)' }} aria-label="Descargar">↓</button>
        </a>
      )}
    </div>
  )
}

function renderLocation(msg: ParsedMessage) {
  return (
    <div className="media-marker">
      <span className="media-marker-icon">📍</span>
      <span>{msg.content || 'Ubicación compartida'}</span>
    </div>
  )
}

function renderContact(msg: ParsedMessage) {
  return (
    <div className="media-marker">
      <span className="media-marker-icon">👤</span>
      <span>{msg.content || 'Contacto compartido'}</span>
    </div>
  )
}

function renderCall(msg: ParsedMessage) {
  const isVideo = msg.type === 'video_call'
  const missed = msg.content.toLowerCase().includes('perdid') || msg.content.toLowerCase().includes('missed')
  const icon = isVideo ? '📹' : '📞'
  const label = isVideo
    ? (missed ? 'Videollamada perdida' : 'Videollamada')
    : (missed ? 'Llamada de voz perdida' : 'Llamada de voz')

  return (
    <div className="call-event-bubble" role="listitem" aria-label={label}>
      <span className="call-icon">{icon}</span>
      <div className="call-info">
        <div className="call-label" style={{ color: missed ? 'var(--text-deleted)' : 'var(--text-primary)' }}>{label}</div>
        {msg.callDuration && <div className="call-duration">{msg.callDuration}</div>}
      </div>
    </div>
  )
}

function renderDeleted() {
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 5, color: 'var(--text-deleted)', fontStyle: 'italic' }}>
      <span>🚫</span>
      <span>Se eliminó este mensaje</span>
    </span>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  isGroupStart,
  isGroupEnd,
  showSenderLabel,
  senderColor,
  isSelf,
  avatarLetter,
  avatarColor,
  onImageClick,
  onJumpToQuote,
}) => {
  const timeStr = format(message.timestamp, 'HH:mm', { locale: es })
  const side = isSelf ? 'sent' : 'received'

  const bubbleClass = [
    'msg-bubble',
    `msg-bubble--${side}`,
    message.isDeleted ? 'msg-bubble--deleted' : '',
    isGroupStart ? 'is-group-start' : '',
    isGroupEnd ? 'is-group-end' : '',
  ].filter(Boolean).join(' ')

  const rowClass = [
    'msg-row',
    `msg-row--${side}`,
    isGroupStart ? 'msg-row--group-start' : 'msg-row--group-middle',
    isGroupEnd ? 'msg-row--group-end' : '',
  ].filter(Boolean).join(' ')

  function renderContent() {
    if (message.isDeleted) return renderDeleted()
    switch (message.type) {
      case 'image': return renderImage(message, onImageClick ?? (() => {}))
      case 'sticker': return renderSticker(message)
      case 'gif': return renderImage(message, onImageClick ?? (() => {}))
      case 'video': return renderVideo(message)
      case 'audio':
      case 'voice_note': return renderAudio(message)
      case 'document': return renderDocument(message)
      case 'location': return renderLocation(message)
      case 'contact': return renderContact(message)
      case 'call':
      case 'video_call': return renderCall(message)
      default:
        return (
          <p className="msg-text">
            {message.content}
          </p>
        )
    }
  }

  return (
    <div className={rowClass} data-msg-id={message.id} role="listitem">
      {/* Avatar (only on received, only at group end) */}
      {!isSelf && (
        <div
          className={`msg-avatar ${!isGroupEnd ? 'msg-avatar--hidden' : ''}`}
          style={{ background: avatarColor }}
          aria-hidden
        >
          {isGroupEnd ? avatarLetter : ''}
        </div>
      )}

      <div className="msg-bubble-wrapper">
        {/* Sender label (group chats) */}
        {showSenderLabel && !isSelf && message.sender && (
          <div
            className="msg-sender-label"
            style={{ color: senderColor }}
            aria-label={`De: ${message.sender}`}
          >
            {message.sender}
          </div>
        )}

        <div className={bubbleClass}>
          {/* Quoted reply */}
          {message.quotedContent && (
            <div
              className="msg-quoted"
              role="blockquote"
              aria-label={`Respuesta a ${message.quotedSender ?? 'mensaje'}`}
              onClick={() => onJumpToQuote?.(message.id)}
              tabIndex={0}
            >
              {message.quotedSender && (
                <div className="msg-quoted-sender">{message.quotedSender}</div>
              )}
              <div className="msg-quoted-text">{message.quotedContent}</div>
            </div>
          )}

          {/* Main content */}
          {renderContent()}

          {/* Timestamp */}
          <div className="msg-meta">
            <time className="msg-time" dateTime={message.timestamp.toISOString()} title={message.timestamp.toLocaleString('es')}>
              {timeStr}
            </time>
          </div>
        </div>
      </div>

      {/* Self avatar placeholder for layout balance */}
      {isSelf && <div style={{ width: 0 }} aria-hidden />}
    </div>
  )
}

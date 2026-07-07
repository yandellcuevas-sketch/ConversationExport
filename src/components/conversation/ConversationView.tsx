import React, { useRef, useEffect, useState, useCallback } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import type { RenderItem, ParticipantColor } from '../../types'
import { MessageBubble } from '../messages/MessageBubble'
import { DaySeparator, YearSeparator, SilenceSeparator } from '../timeline/Separators'
import { useAppStore } from '../../store/app-store'

interface ConversationViewProps {
  renderItems: RenderItem[]
  participantColors: ParticipantColor[]
  selfParticipant: string | null
  onImageClick: (url: string) => void
}

function getInitial(name: string): string {
  return name.trim().charAt(0).toUpperCase()
}

function getParticipantInfo(
  sender: string | null,
  participantColors: ParticipantColor[],
  selfParticipant: string | null
): { color: string; isSelf: boolean; avatarColor: string } {
  if (!sender) return { color: 'var(--text-secondary)', isSelf: false, avatarColor: '#666' }

  const pc = participantColors.find(p => p.name === sender)
  const isSelf = sender === selfParticipant
  return {
    color: pc?.color ?? '#53bdeb',
    isSelf,
    avatarColor: pc?.color ?? '#53bdeb',
  }
}

export const ConversationView: React.FC<ConversationViewProps> = ({
  renderItems,
  participantColors,
  selfParticipant,
  onImageClick,
}) => {
  const parentRef = useRef<HTMLDivElement>(null)
  const { jumpToIndex, clearJump } = useAppStore()
  const [atBottom, setAtBottom] = useState(true)

  const virtualizer = useVirtualizer({
    count: renderItems.length,
    getScrollElement: () => parentRef.current,
    estimateSize: (index) => {
      const item = renderItems[index]
      if (!item) return 50
      switch (item.kind) {
        case 'day_separator': return 52
        case 'year_separator': return 48
        case 'silence_separator': return 36
        case 'system_event': return 40
        case 'message': {
          const type = item.message.type
          if (['image', 'video', 'gif'].includes(type)) return 230
          if (['audio', 'voice_note'].includes(type)) return 72
          if (type === 'sticker') return 160
          if (type === 'document') return 80
          // Text: estimate by content length
          const len = (item.message.content ?? '').length
          const lines = Math.ceil(len / 45)
          return 36 + lines * 20 + (item.showSenderLabel ? 18 : 0) + (item.message.quotedContent ? 60 : 0)
        }
        default: return 50
      }
    },
    overscan: 15,
  })

  // Jump to index from store
  useEffect(() => {
    if (jumpToIndex !== null && jumpToIndex >= 0 && jumpToIndex < renderItems.length) {
      virtualizer.scrollToIndex(jumpToIndex, { align: 'center', behavior: 'smooth' })
      clearJump()
    }
  }, [jumpToIndex, renderItems.length, virtualizer, clearJump])

  // Scroll to bottom on load
  useEffect(() => {
    if (renderItems.length > 0) {
      virtualizer.scrollToIndex(renderItems.length - 1, { align: 'end' })
    }
  }, [])  // eslint-disable-line react-hooks/exhaustive-deps

  // Track if we are at the bottom
  const handleScroll = useCallback(() => {
    const el = parentRef.current
    if (!el) return
    const atB = el.scrollHeight - el.scrollTop - el.clientHeight < 80
    setAtBottom(atB)
  }, [])

  function scrollToBottom() {
    virtualizer.scrollToIndex(renderItems.length - 1, { align: 'end', behavior: 'smooth' })
  }

  function scrollToTop() {
    virtualizer.scrollToIndex(0, { align: 'start', behavior: 'smooth' })
  }

  // Expose scroll functions via ref would be nicer, but store-based jumpTo covers the cases
  useEffect(() => {
    const el = parentRef.current
    if (el) el.addEventListener('scroll', handleScroll, { passive: true })
    return () => el?.removeEventListener('scroll', handleScroll)
  }, [handleScroll])

  const virtualItems = virtualizer.getVirtualItems()

  return (
    <div
      ref={parentRef}
      className="conversation-scroll-area"
      role="log"
      aria-label="Conversación reconstruida"
      aria-live="off"
    >
      <div
        className="virtual-list"
        style={{ height: `${virtualizer.getTotalSize()}px` }}
      >
        {virtualItems.map(vItem => {
          const item = renderItems[vItem.index]
          if (!item) return null

          return (
            <div
              key={vItem.key}
              data-index={vItem.index}
              ref={virtualizer.measureElement}
              className="virtual-item"
              style={{ transform: `translateY(${vItem.start}px)` }}
            >
              <RenderItemView
                item={item}
                participantColors={participantColors}
                selfParticipant={selfParticipant}
                onImageClick={onImageClick}
              />
            </div>
          )
        })}
      </div>

      {/* Scroll to bottom FAB */}
      {!atBottom && (
        <button
          className="icon-btn"
          onClick={scrollToBottom}
          aria-label="Ir al final"
          style={{
            position: 'sticky',
            bottom: 16,
            right: 16,
            float: 'right',
            background: 'var(--bg-header)',
            border: '1px solid var(--border)',
            width: 40, height: 40,
            boxShadow: '0 2px 8px var(--shadow)',
            zIndex: 10,
          }}
        >
          ↓
        </button>
      )}
    </div>
  )
}

// ─── Per-item renderer ────────────────────────────────────────────────────────

const RenderItemView: React.FC<{
  item: RenderItem
  participantColors: ParticipantColor[]
  selfParticipant: string | null
  onImageClick: (url: string) => void
}> = ({ item, participantColors, selfParticipant, onImageClick }) => {
  const jumpTo = useAppStore(s => s.jumpTo)
  const messageToRender = useAppStore(s => s.renderItems)

  switch (item.kind) {
    case 'day_separator':
      return <DaySeparator item={item} />

    case 'year_separator':
      return <YearSeparator item={item} />

    case 'silence_separator':
      return <SilenceSeparator item={item} />

    case 'system_event':
      return (
        <div className="system-event" role="note" aria-label={item.message.content}>
          <div className="system-event-bubble">{item.message.content}</div>
        </div>
      )

    case 'message': {
      const msg = item.message
      const { color, isSelf, avatarColor } = getParticipantInfo(msg.sender, participantColors, selfParticipant)

      return (
        <MessageBubble
          message={msg}
          isGroupStart={item.isGroupStart}
          isGroupEnd={item.isGroupEnd}
          showSenderLabel={item.showSenderLabel}
          senderColor={color}
          isSelf={isSelf}
          avatarLetter={getInitial(msg.sender ?? '?')}
          avatarColor={avatarColor}
          onImageClick={onImageClick}
          onJumpToQuote={() => {
            // Jump to the quoted message — simplified: search by content
            const idx = messageToRender.findIndex(
              ri => ri.kind === 'message' && ri.message.id === msg.id
            )
            if (idx >= 0) jumpTo(idx)
          }}
        />
      )
    }

    default:
      return null
  }
}

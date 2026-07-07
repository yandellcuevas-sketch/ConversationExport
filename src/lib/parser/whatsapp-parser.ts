import type { ParsedMessage, MessageType } from '../../types'

// ─── Patterns ─────────────────────────────────────────────────────────────────

/**
 * WhatsApp export timestamp patterns.
 * Group 1: date part, Group 2: time part, Group 3: rest of the line
 */
const TIMESTAMP_PATTERNS = [
  // iOS: [DD/MM/YYYY, HH:MM:SS] or [D/M/YY, H:MM:SS AM/PM]
  /^\[(\d{1,2}\/\d{1,2}\/\d{2,4}),\s*(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[aApP][mM])?)\]\s*(.*)/,
  // Android (most common): DD/MM/YYYY, HH:MM -
  /^(\d{1,2}\/\d{1,2}\/\d{2,4}),\s*(\d{1,2}:\d{2}(?:\s*[aApP][mM])?)\s*-\s*(.*)/,
  // Android US locale: M/D/YY, H:MM AM/PM -
  /^(\d{1,2}\/\d{1,2}\/\d{2,4}),\s*(\d{1,2}:\d{2}:\d{2}\s*[aApP][mM])\s*-\s*(.*)/,
]

/** Sender extraction from the rest-of-line after timestamp */
const SENDER_PATTERN = /^([^:]{1,80}):\s+([\s\S]+)$/

/** Media / attachment references */
const MEDIA_OMITTED_PATTERNS = [
  /^<[Mm]edia\s+[Oo]mitt?id[ao]>$/,
  /^<[Aa]rchivo\s+[Aa]djunto>$/,
  /^\(archivo adjunto\)$/i,
  /^image omitted$/i,
  /^video omitted$/i,
  /^audio omitted$/i,
  /^sticker omitted$/i,
  /^document omitted$/i,
  /^GIF omitted$/i,
]

/** File extension pattern — indicates an attached file */
const ATTACHED_FILE_PATTERN =
  /^(.+\.(jpg|jpeg|png|gif|webp|heic|heif|mp4|mov|avi|mkv|3gp|mp3|ogg|opus|aac|m4a|wav|pdf|doc|docx|xls|xlsx|ppt|pptx|zip|rar|7z|txt|vcf|csv))\s*(\([^)]*\))?$/i

/** Sticker pattern */
const STICKER_PATTERN = /^(.+\.webp)\s*(\([^)]*\))?$/i

/** Deleted message patterns (ES + EN) */
const DELETED_PATTERNS = [
  /^Se eliminó este mensaje\.?$/i,
  /^Este mensaje fue eliminado\.?$/i,
  /^Eliminaste este mensaje\.?$/i,
  /^This message was deleted\.?$/i,
  /^You deleted this message\.?$/i,
]

/** Call event patterns */
const CALL_PATTERNS = [
  /^(Llamada de voz perdida|Missed voice call)/i,
  /^(Videollamada perdida|Missed video call)/i,
  /^(Llamada de voz|Voice call)(\s*,\s*\d+[:\d]*)?/i,
  /^(Videollamada|Video call)(\s*,\s*\d+[:\d]*)?/i,
]

/** Group / participant system event patterns */
const SYSTEM_PATTERNS = [
  /added you|te agregó|añadió/i,
  /left|salió|abandonó/i,
  /removed|eliminó|expulsó/i,
  /changed the (subject|description|icon)|cambió (el asunto|el tema|el ícono|la descripción)/i,
  /created (group|this)|creó (el grupo|este)/i,
  /joined using this group|se unió/i,
  /security code changed|código de seguridad cambió/i,
  /messages and calls are end-to-end encrypted|mensajes y llamadas están cifrad/i,
  /changed their phone number|cambió su número/i,
  /now an admin|ahora es administrador/i,
  /no longer an admin|ya no es administrador/i,
  /pinned a message|fijó un mensaje/i,
  /turned on disappearing messages|activó los mensajes temporales/i,
  /turned off disappearing messages|desactivó los mensajes temporales/i,
]

// ─── Date Parsing ─────────────────────────────────────────────────────────────

function parseTimestamp(datePart: string, timePart: string): Date {
  // Normalize separators and spaces
  const d = datePart.trim()
  const t = timePart.trim()

  const dateSegments = d.split('/')
  if (dateSegments.length !== 3) return new Date(NaN)

  let [a, b, c] = dateSegments.map(Number)

  // Expand 2-digit year
  if (c < 100) c += c >= 0 && c <= 30 ? 2000 : 1900

  // Determine day/month — try day/month/year (international) first
  // If day > 12, it must be day-first; if month part > 12 it's month-first
  let day: number, month: number, year: number
  if (a > 12) {
    // a must be day (DD/MM/YYYY)
    day = a; month = b; year = c
  } else if (b > 12) {
    // b must be day (MM/DD/YYYY) - US locale
    month = a; day = b; year = c
  } else {
    // Ambiguous — default to DD/MM/YYYY (most common outside US)
    day = a; month = b; year = c
  }

  // Parse time
  const timeMatch = t.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?/)
  if (!timeMatch) return new Date(NaN)

  let hours = parseInt(timeMatch[1], 10)
  const minutes = parseInt(timeMatch[2], 10)
  const seconds = timeMatch[3] ? parseInt(timeMatch[3], 10) : 0
  const ampm = timeMatch[4]?.toUpperCase()

  if (ampm === 'PM' && hours !== 12) hours += 12
  if (ampm === 'AM' && hours === 12) hours = 0

  return new Date(year, month - 1, day, hours, minutes, seconds)
}

// ─── Type Detection ───────────────────────────────────────────────────────────

function detectMediaType(
  content: string,
  filename: string | null
): { type: MessageType; mediaMimeType: string | null } {
  const target = filename ?? content

  if (/\.(jpg|jpeg|png|gif|webp|heic|heif)$/i.test(target)) {
    return { type: 'image', mediaMimeType: null }
  }
  if (/\.(mp4|mov|avi|mkv|3gp|webm)$/i.test(target)) {
    return { type: 'video', mediaMimeType: null }
  }
  if (/\.(mp3|aac|m4a|wav)$/i.test(target)) {
    return { type: 'audio', mediaMimeType: null }
  }
  if (/\.(ogg|opus)$/i.test(target)) {
    return { type: 'voice_note', mediaMimeType: 'audio/ogg' }
  }
  if (/\.webp$/i.test(target)) {
    return { type: 'sticker', mediaMimeType: 'image/webp' }
  }
  if (/\.gif$/i.test(target)) {
    return { type: 'gif', mediaMimeType: 'image/gif' }
  }
  if (/\.(pdf|doc|docx|xls|xlsx|ppt|pptx|zip|rar|7z|txt|csv|vcf)$/i.test(target)) {
    return { type: 'document', mediaMimeType: null }
  }
  return { type: 'unknown', mediaMimeType: null }
}

function getMessageType(
  content: string,
  sender: string | null
): {
  type: MessageType
  mediaFilename: string | null
  isDeleted: boolean
  isSystem: boolean
  callDuration: string | null
} {
  const trimmed = content.trim()

  // System message (no sender)
  if (sender === null) {
    // Check participant events
    if (/added|agregó|añadió/i.test(trimmed)) {
      return { type: 'participant_join', mediaFilename: null, isDeleted: false, isSystem: true, callDuration: null }
    }
    if (/left|salió|abandonó|removed|eliminó|expulsó/i.test(trimmed)) {
      return { type: 'participant_leave', mediaFilename: null, isDeleted: false, isSystem: true, callDuration: null }
    }
    if (/changed|cambió|created|creó|joined|se unió|pinned|fijó/i.test(trimmed)) {
      return { type: 'group_change', mediaFilename: null, isDeleted: false, isSystem: true, callDuration: null }
    }
    return { type: 'system', mediaFilename: null, isDeleted: false, isSystem: true, callDuration: null }
  }

  // Deleted message
  if (DELETED_PATTERNS.some(p => p.test(trimmed))) {
    return { type: 'deleted', mediaFilename: null, isDeleted: true, isSystem: false, callDuration: null }
  }

  // Call events
  for (const pattern of CALL_PATTERNS) {
    const m = trimmed.match(pattern)
    if (m) {
      const durationMatch = trimmed.match(/(\d+:\d+|\d+\s*min)/i)
      const isVideo = /video|videollamada/i.test(trimmed)
      return {
        type: isVideo ? 'video_call' : 'call',
        mediaFilename: null,
        isDeleted: false,
        isSystem: false,
        callDuration: durationMatch ? durationMatch[0] : null,
      }
    }
  }

  // Media omitted
  if (MEDIA_OMITTED_PATTERNS.some(p => p.test(trimmed))) {
    // Try to detect type from context
    if (/imagen|image/i.test(trimmed)) return { type: 'image', mediaFilename: null, isDeleted: false, isSystem: false, callDuration: null }
    if (/video/i.test(trimmed)) return { type: 'video', mediaFilename: null, isDeleted: false, isSystem: false, callDuration: null }
    if (/audio/i.test(trimmed)) return { type: 'audio', mediaFilename: null, isDeleted: false, isSystem: false, callDuration: null }
    if (/sticker/i.test(trimmed)) return { type: 'sticker', mediaFilename: null, isDeleted: false, isSystem: false, callDuration: null }
    if (/GIF/i.test(trimmed)) return { type: 'gif', mediaFilename: null, isDeleted: false, isSystem: false, callDuration: null }
    // Generic — return unknown media
    return { type: 'image', mediaFilename: null, isDeleted: false, isSystem: false, callDuration: null }
  }

  // Attached file reference (e.g., "IMG-20230101-WA0001.jpg (file attached)")
  const attachedMatch = trimmed.match(ATTACHED_FILE_PATTERN)
  if (attachedMatch) {
    const filename = attachedMatch[1]
    const { type, mediaMimeType: _ } = detectMediaType(trimmed, filename)
    return { type, mediaFilename: filename, isDeleted: false, isSystem: false, callDuration: null }
  }

  // System event with sender (e.g. "John changed the subject to…")
  if (SYSTEM_PATTERNS.some(p => p.test(trimmed))) {
    return { type: 'group_change', mediaFilename: null, isDeleted: false, isSystem: false, callDuration: null }
  }

  // Default: text
  return { type: 'text', mediaFilename: null, isDeleted: false, isSystem: false, callDuration: null }
}

// ─── Quoted Reply Detection ───────────────────────────────────────────────────

function extractQuotedReply(content: string): {
  quotedSender: string | null
  quotedContent: string | null
  actualContent: string
} {
  // WhatsApp quoted replies in exports look like:
  // ‎[quoted sender]: [quoted text]\n[actual reply]
  // or start with > in some formats
  // Unicode LTR mark: \u200e
  const cleaned = content.replace(/\u200e/g, '')
  
  // Pattern: line starting with "> Sender: content" followed by actual message
  const quotedBlockMatch = cleaned.match(/^>\s*([^:]+):\s*(.+?)(?:\n|$)([\s\S]*)/)
  if (quotedBlockMatch) {
    return {
      quotedSender: quotedBlockMatch[1].trim(),
      quotedContent: quotedBlockMatch[2].trim(),
      actualContent: quotedBlockMatch[3].trim() || cleaned,
    }
  }

  return { quotedSender: null, quotedContent: null, actualContent: cleaned }
}

// ─── Main Parser ──────────────────────────────────────────────────────────────

export interface ParseResult {
  messages: ParsedMessage[]
  participants: string[]
  startDate: Date | null
  endDate: Date | null
  formatDetected: 'ios' | 'android' | 'unknown'
  totalLines: number
  skippedLines: number
}

function generateId(index: number): string {
  return `msg_${index}_${Math.random().toString(36).slice(2, 7)}`
}

export function parseWhatsAppExport(
  rawText: string,
  mediaMap: Map<string, string> = new Map()
): ParseResult {
  // Strip BOM and normalize line endings
  const text = rawText
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')

  const lines = text.split('\n')
  const messages: ParsedMessage[] = []
  const participantSet = new Set<string>()
  let formatDetected: 'ios' | 'android' | 'unknown' = 'unknown'
  let skippedLines = 0
  let currentMsgLines: string[] = []
  let currentTimestamp: Date | null = null
  let currentSender: string | null = null
  let messageIndex = 0

  function flushCurrentMessage() {
    if (currentMsgLines.length === 0 || currentTimestamp === null) return

    const rawLine = currentMsgLines[0]
    const fullContent = currentMsgLines.join('\n').trim()

    const { quotedSender, quotedContent, actualContent } = extractQuotedReply(fullContent)

    const {
      type,
      mediaFilename,
      isDeleted,
      isSystem,
      callDuration,
    } = getMessageType(actualContent, currentSender)

    const { mediaMimeType } = mediaFilename
      ? detectMediaType(actualContent, mediaFilename)
      : { mediaMimeType: null }

    // Resolve media object URL from the map
    let mediaObjectUrl: string | null = null
    if (mediaFilename) {
      // Try exact match first, then case-insensitive
      const exactUrl = mediaMap.get(mediaFilename)
      if (exactUrl) {
        mediaObjectUrl = exactUrl
      } else {
        for (const [key, url] of mediaMap.entries()) {
          if (key.toLowerCase() === mediaFilename.toLowerCase()) {
            mediaObjectUrl = url
            break
          }
        }
      }
    }

    const msg: ParsedMessage = {
      id: generateId(messageIndex),
      index: messageIndex,
      timestamp: currentTimestamp,
      sender: currentSender,
      content: isSystem ? fullContent : actualContent,
      type,
      mediaFilename,
      mediaObjectUrl,
      mediaMimeType,
      mediaDuration: null,
      quotedSender,
      quotedContent,
      isDeleted,
      isSystem: isSystem || currentSender === null,
      callDuration,
      rawLine,
    }

    if (currentSender) participantSet.add(currentSender)
    messages.push(msg)
    messageIndex++
    currentMsgLines = []
    currentTimestamp = null
    currentSender = null
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    // Try each timestamp pattern
    let matched = false
    for (let pi = 0; pi < TIMESTAMP_PATTERNS.length; pi++) {
      const pattern = TIMESTAMP_PATTERNS[pi]
      const m = line.match(pattern)
      if (!m) continue

      // Flush previous message before starting new one
      flushCurrentMessage()

      const datePart = m[1]
      const timePart = m[2]
      const rest = m[3].trim()

      const ts = parseTimestamp(datePart, timePart)
      if (isNaN(ts.getTime())) {
        skippedLines++
        break
      }

      if (formatDetected === 'unknown') {
        formatDetected = pi === 0 ? 'ios' : 'android'
      }

      currentTimestamp = ts

      // Try to extract sender: rest matches "SenderName: message content"
      const senderMatch = rest.match(SENDER_PATTERN)
      if (senderMatch) {
        // Make sure sender isn't suspiciously long (> 80 chars → likely system msg)
        const potentialSender = senderMatch[1].trim()
        const potentialContent = senderMatch[2].trim()
        if (potentialSender.length <= 80 && !SYSTEM_PATTERNS.some(p => p.test(potentialSender))) {
          currentSender = potentialSender
          currentMsgLines = [potentialContent]
        } else {
          // Treat whole rest as system message
          currentSender = null
          currentMsgLines = [rest]
        }
      } else {
        // No colon → system message
        currentSender = null
        currentMsgLines = [rest]
      }

      matched = true
      break
    }

    if (!matched) {
      // Continuation line of current message
      if (currentMsgLines.length > 0) {
        currentMsgLines.push(line)
      } else {
        skippedLines++
      }
    }
  }

  // Flush last message
  flushCurrentMessage()

  return {
    messages,
    participants: Array.from(participantSet),
    startDate: messages.length > 0 ? messages[0].timestamp : null,
    endDate: messages.length > 0 ? messages[messages.length - 1].timestamp : null,
    formatDetected,
    totalLines: lines.length,
    skippedLines,
  }
}

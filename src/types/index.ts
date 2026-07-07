// ─── Message Types ───────────────────────────────────────────────────────────

export type MessageType =
  | 'text'
  | 'image'
  | 'video'
  | 'audio'
  | 'voice_note'
  | 'sticker'
  | 'gif'
  | 'document'
  | 'location'
  | 'contact'
  | 'link'
  | 'deleted'
  | 'call'
  | 'video_call'
  | 'system'
  | 'group_change'
  | 'participant_join'
  | 'participant_leave'
  | 'unknown'

// ─── Parsed Message ───────────────────────────────────────────────────────────

export interface ParsedMessage {
  id: string
  index: number
  timestamp: Date
  sender: string | null     // null for system/group events
  content: string           // display content
  type: MessageType
  mediaFilename: string | null    // referenced media file in export
  mediaObjectUrl: string | null   // resolved blob URL if media available
  mediaMimeType: string | null
  mediaDuration: string | null    // for audio/video if parseable
  quotedSender: string | null
  quotedContent: string | null
  isDeleted: boolean
  isSystem: boolean
  callDuration: string | null
  rawLine: string
}

// ─── Render Items (what the virtual scroller iterates over) ───────────────────

export type RenderItemType =
  | 'day_separator'
  | 'year_separator'
  | 'silence_separator'
  | 'message'
  | 'system_event'

export interface DaySeparatorItem {
  kind: 'day_separator'
  id: string
  date: Date
  label: string
}

export interface YearSeparatorItem {
  kind: 'year_separator'
  id: string
  date: Date
  label: string
}

export interface SilenceSeparatorItem {
  kind: 'silence_separator'
  id: string
  durationLabel: string
}

export interface MessageItem {
  kind: 'message'
  id: string
  message: ParsedMessage
  /** True if this is the first message in a consecutive group from same sender */
  isGroupStart: boolean
  /** True if this is the last message in a consecutive group from same sender */
  isGroupEnd: boolean
  /** Show the sender name label above this bubble */
  showSenderLabel: boolean
}

export interface SystemEventItem {
  kind: 'system_event'
  id: string
  message: ParsedMessage
}

export type RenderItem =
  | DaySeparatorItem
  | YearSeparatorItem
  | SilenceSeparatorItem
  | MessageItem
  | SystemEventItem

// ─── Conversation Meta ────────────────────────────────────────────────────────

export interface ConversationMeta {
  id: string
  name: string
  participants: string[]
  messageCount: number
  startDate: Date | null
  endDate: Date | null
  createdAt: Date
  hasMedia: boolean
}

// ─── Search ───────────────────────────────────────────────────────────────────

export type SearchFilterType =
  | 'all'
  | 'text'
  | 'image'
  | 'video'
  | 'audio'
  | 'document'
  | 'system'

export interface SearchResult {
  messageIndex: number       // index into the flat messages array
  renderIndex: number        // index into the render items array
  snippet: string
  sender: string | null
  timestamp: Date
  matchStart: number
  matchEnd: number
}

// ─── App State ────────────────────────────────────────────────────────────────

export interface LoadingState {
  isLoading: boolean
  progress: number          // 0-100
  stage: string
}

export interface ParticipantColor {
  name: string
  color: string           // CSS color string
  isLeft: boolean         // false = right (the "self" side)
}

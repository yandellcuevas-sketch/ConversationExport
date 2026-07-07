import { create } from 'zustand'
import type { ParsedMessage, RenderItem, ConversationMeta, SearchResult, ParticipantColor } from '../types'
import { buildRenderItems, buildTimelineMarks, type TimelineMark } from '../lib/chronology/engine'

// Predefined colors for participants (WhatsApp-inspired palette)
const PARTICIPANT_COLORS = [
  '#e06c75', '#61afef', '#98c379', '#e5c07b',
  '#c678dd', '#56b6c2', '#d19a66', '#abb2bf',
  '#ff6b6b', '#4ecdc4', '#45b7d1', '#96ceb4',
]

function assignParticipantColors(
  participants: string[],
  selfParticipant: string | null
): ParticipantColor[] {
  return participants.map((name, i) => ({
    name,
    color: PARTICIPANT_COLORS[i % PARTICIPANT_COLORS.length],
    isLeft: name !== selfParticipant,
  }))
}

// ─── State Shape ──────────────────────────────────────────────────────────────

export interface AppState {
  // Conversation list
  conversations: ConversationMeta[]
  currentConversationId: string | null

  // Current conversation data
  messages: ParsedMessage[]
  renderItems: RenderItem[]
  timelineMarks: TimelineMark[]
  mediaMap: Map<string, string>

  // Participants
  participants: string[]
  participantColors: ParticipantColor[]
  selfParticipant: string | null

  // Loading
  isLoading: boolean
  loadingProgress: number
  loadingStage: string
  error: string | null

  // Search
  searchQuery: string
  searchParticipant: string
  searchType: string
  searchResults: SearchResult[]
  activeSearchIndex: number
  isSearchOpen: boolean

  // Navigation
  jumpToIndex: number | null  // renderItems index to scroll to

  // Page (no router)
  page: 'home' | 'conversation'

  // Actions
  setConversations: (c: ConversationMeta[]) => void
  setCurrentConversation: (id: string | null) => void
  setMessages: (msgs: ParsedMessage[], mediaMap: Map<string, string>) => void
  setSelfParticipant: (name: string | null) => void
  setLoading: (loading: boolean, progress?: number, stage?: string) => void
  setError: (err: string | null) => void
  setSearch: (query: string, participant?: string, type?: string) => void
  setActiveSearchIndex: (i: number) => void
  openSearch: () => void
  closeSearch: () => void
  jumpTo: (renderIndex: number) => void
  clearJump: () => void
  navigateTo: (page: 'home' | 'conversation') => void
  clearConversation: () => void
}

// ─── Search Logic ─────────────────────────────────────────────────────────────

function runSearch(
  messages: ParsedMessage[],
  renderItems: RenderItem[],
  query: string,
  participant: string,
  typeFilter: string
): SearchResult[] {
  if (!query.trim() && !participant && !typeFilter) return []

  const q = query.toLowerCase().trim()
  const results: SearchResult[] = []

  // Build a map from message.id → renderItem index
  const msgToRender = new Map<string, number>()
  renderItems.forEach((item, idx) => {
    if (item.kind === 'message') {
      msgToRender.set(item.message.id, idx)
    }
  })

  for (const msg of messages) {
    if (msg.isSystem && typeFilter !== 'system') continue

    // Participant filter
    if (participant && msg.sender !== participant) continue

    // Type filter
    if (typeFilter && typeFilter !== 'all') {
      if (typeFilter === 'system' && !msg.isSystem) continue
      if (typeFilter !== 'system' && msg.type !== typeFilter) continue
    }

    // Text search
    const content = msg.content.toLowerCase()
    let matchStart = -1
    let matchEnd = -1

    if (q) {
      const idx = content.indexOf(q)
      if (idx === -1) continue
      matchStart = idx
      matchEnd = idx + q.length
    }

    const renderIndex = msgToRender.get(msg.id) ?? -1
    const snippet =
      matchStart >= 0
        ? msg.content.slice(Math.max(0, matchStart - 20), matchEnd + 50)
        : msg.content.slice(0, 80)

    results.push({
      messageIndex: msg.index,
      renderIndex,
      snippet,
      sender: msg.sender,
      timestamp: msg.timestamp,
      matchStart,
      matchEnd,
    })
  }

  return results.slice(0, 500) // cap at 500 results
}

// ─── Store ────────────────────────────────────────────────────────────────────

export const useAppStore = create<AppState>((set, get) => ({
  conversations: [],
  currentConversationId: null,
  messages: [],
  renderItems: [],
  timelineMarks: [],
  mediaMap: new Map(),
  participants: [],
  participantColors: [],
  selfParticipant: null,
  isLoading: false,
  loadingProgress: 0,
  loadingStage: '',
  error: null,
  searchQuery: '',
  searchParticipant: '',
  searchType: '',
  searchResults: [],
  activeSearchIndex: 0,
  isSearchOpen: false,
  jumpToIndex: null,
  page: 'home',

  setConversations: (conversations) => set({ conversations }),

  setCurrentConversation: (id) => set({ currentConversationId: id }),

  setMessages: (msgs, mediaMap) => {
    const { renderItems, dateIndex } = buildRenderItems(msgs)
    const timelineMarks = buildTimelineMarks(dateIndex)
    const participants = Array.from(new Set(msgs.map(m => m.sender).filter(Boolean) as string[]))
    const { selfParticipant } = get()
    const participantColors = assignParticipantColors(participants, selfParticipant)

    // Apply resolved media URLs to messages
    const resolvedMsgs = msgs.map(m => {
      if (m.mediaFilename && !m.mediaObjectUrl) {
        const url = mediaMap.get(m.mediaFilename) ??
          [...mediaMap.entries()].find(([k]) => k.toLowerCase() === m.mediaFilename!.toLowerCase())?.[1] ??
          null
        return url ? { ...m, mediaObjectUrl: url } : m
      }
      return m
    })

    set({ messages: resolvedMsgs, renderItems, timelineMarks, mediaMap, participants, participantColors })
  },

  setSelfParticipant: (name) => {
    const { participants } = get()
    const participantColors = assignParticipantColors(participants, name)
    set({ selfParticipant: name, participantColors })
  },

  setLoading: (isLoading, loadingProgress = 0, loadingStage = '') =>
    set({ isLoading, loadingProgress, loadingStage }),

  setError: (error) => set({ error }),

  setSearch: (query, participant = '', type = '') => {
    const { messages, renderItems } = get()
    const searchResults = runSearch(messages, renderItems, query, participant, type)
    set({
      searchQuery: query,
      searchParticipant: participant,
      searchType: type,
      searchResults,
      activeSearchIndex: 0,
    })
  },

  setActiveSearchIndex: (i) => set({ activeSearchIndex: i }),

  openSearch: () => set({ isSearchOpen: true }),
  closeSearch: () => set({ isSearchOpen: false, searchQuery: '', searchResults: [], activeSearchIndex: 0 }),

  jumpTo: (renderIndex) => set({ jumpToIndex: renderIndex }),
  clearJump: () => set({ jumpToIndex: null }),

  navigateTo: (page) => set({ page }),

  clearConversation: () =>
    set({
      currentConversationId: null,
      messages: [],
      renderItems: [],
      timelineMarks: [],
      mediaMap: new Map(),
      participants: [],
      participantColors: [],
      selfParticipant: null,
      searchQuery: '',
      searchResults: [],
      page: 'home',
    }),
}))

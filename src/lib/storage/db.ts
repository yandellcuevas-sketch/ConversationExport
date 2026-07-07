import { openDB, type IDBPDatabase } from 'idb'
import type { ParsedMessage, ConversationMeta } from '../../types'

const DB_NAME = 'conversation-export'
const DB_VERSION = 1

interface ConversationExportDB {
  conversations: { key: string; value: ConversationMeta }
  messages: {
    key: string
    value: ParsedMessage & { conversationId: string }
    indexes: { 'by-conversation': string; 'by-timestamp': Date }
  }
}

let dbInstance: IDBPDatabase<ConversationExportDB> | null = null

async function getDb(): Promise<IDBPDatabase<ConversationExportDB>> {
  if (dbInstance) return dbInstance
  dbInstance = await openDB<ConversationExportDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('conversations')) {
        db.createObjectStore('conversations', { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains('messages')) {
        const msgStore = db.createObjectStore('messages', { keyPath: 'id' })
        msgStore.createIndex('by-conversation', 'conversationId', { unique: false })
        msgStore.createIndex('by-timestamp', 'timestamp', { unique: false })
      }
    },
  })
  return dbInstance
}

export async function saveConversation(meta: ConversationMeta): Promise<void> {
  const db = await getDb()
  await db.put('conversations', meta)
}

export async function listConversations(): Promise<ConversationMeta[]> {
  const db = await getDb()
  return db.getAll('conversations')
}

export async function deleteConversation(id: string): Promise<void> {
  const db = await getDb()
  const tx = db.transaction(['conversations', 'messages'], 'readwrite')
  await tx.objectStore('conversations').delete(id)
  const msgStore = tx.objectStore('messages')
  const index = msgStore.index('by-conversation')
  let cursor = await index.openCursor(IDBKeyRange.only(id))
  while (cursor) {
    await cursor.delete()
    cursor = await cursor.continue()
  }
  await tx.done
}

export async function deleteAllData(): Promise<void> {
  const db = await getDb()
  await db.clear('conversations')
  await db.clear('messages')
}

const BATCH_SIZE = 500

export async function saveMessages(
  conversationId: string,
  messages: ParsedMessage[],
  onProgress?: (pct: number) => void
): Promise<void> {
  const db = await getDb()
  for (let i = 0; i < messages.length; i += BATCH_SIZE) {
    const batch = messages.slice(i, i + BATCH_SIZE)
    const tx = db.transaction('messages', 'readwrite')
    for (const msg of batch) {
      await tx.store.put({ ...msg, conversationId })
    }
    await tx.done
    onProgress?.(Math.round(((i + batch.length) / messages.length) * 100))
  }
}

export async function loadMessages(conversationId: string): Promise<ParsedMessage[]> {
  const db = await getDb()
  const index = db.transaction('messages').store.index('by-conversation')
  const raw = await index.getAll(IDBKeyRange.only(conversationId))
  return raw
    .map(m => ({
      ...m,
      timestamp: m.timestamp instanceof Date ? m.timestamp : new Date(m.timestamp as unknown as string),
    }))
    .sort((a, b) => a.index - b.index)
}

export async function getStorageEstimate(): Promise<{ used: number; total: number } | null> {
  if (!navigator.storage?.estimate) return null
  const est = await navigator.storage.estimate()
  return { used: est.usage ?? 0, total: est.quota ?? 0 }
}

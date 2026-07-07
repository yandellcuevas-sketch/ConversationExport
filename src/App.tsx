import React, { useEffect } from 'react'
import { useAppStore } from './store/app-store'
import { UploadPage } from './pages/UploadPage'
import { ConversationPage } from './pages/ConversationPage'
import { listConversations } from './lib/storage/db'

export default function App() {
  const { page, setConversations } = useAppStore()

  // Load previously saved conversations on startup
  useEffect(() => {
    listConversations()
      .then(convs => {
        if (convs.length > 0) setConversations(convs)
      })
      .catch(() => {
        // IndexedDB may not be available (e.g. private browsing)
      })
  }, [setConversations])

  return page === 'conversation' ? <ConversationPage /> : <UploadPage />
}

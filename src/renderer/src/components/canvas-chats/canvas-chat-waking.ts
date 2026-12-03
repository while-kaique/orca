import { useEffect, useSyncExternalStore } from 'react'
import { useAppStore } from '@/store'
import { useChatRestoring } from '@/lib/chat-restore-progress'
import type { LaunchStep } from './canvas-chat-launch-mask'

/**
 * Fork: chats the flowchart is waking, kept outside the card so the closed card and its hover peek also show
 * the waking, not only the open card. Cleared when the chat is back or after the same give-up as the open card.
 */
const GIVE_UP_MS = 120_000
const wakingSince = new Map<string, number>()
const listeners = new Set<() => void>()
const notify = (): void => listeners.forEach((listener) => listener())

export function markCanvasChatWaking(tabId: string): void {
  if (!wakingSince.has(tabId)) {
    wakingSince.set(tabId, Date.now())
    notify()
  }
}

function clearWaking(tabId: string): void {
  if (wakingSince.delete(tabId)) {
    notify()
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The step of a chat being woken (1 terminal, 2 conversation, 3 Claude drawing), or null when it is not waking. */
export function useCanvasChatWakingStep(tabId: string): LaunchStep | null {
  const since = useSyncExternalStore(subscribe, () => wakingSince.get(tabId) ?? null)
  const livePty = useAppStore((s) => (s.ptyIdsByTabId[tabId]?.length ?? 0) > 0)
  const restoring = useChatRestoring(tabId)
  const conversationLoaded = useAppStore(
    (s) =>
      since !== null &&
      Object.values(s.agentStatusByPaneKey).some(
        (entry) => entry.tabId === tabId && entry.stateStartedAt >= since
      )
  )
  const done = since !== null && livePty && conversationLoaded && !restoring
  useEffect(() => {
    if (since === null) {
      return
    }
    if (done) {
      clearWaking(tabId)
      return
    }
    const left = since + GIVE_UP_MS - Date.now()
    const timer = setTimeout(() => clearWaking(tabId), Math.max(0, left))
    return () => clearTimeout(timer)
  }, [tabId, since, done])
  if (since === null || done) {
    return null
  }
  return !livePty ? 1 : !conversationLoaded ? 2 : 3
}

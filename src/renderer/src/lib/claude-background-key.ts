import { toast } from 'sonner'
import { translate } from '@/i18n/i18n'
import { sendRuntimePtyInput } from '@/runtime/runtime-terminal-inspection'
import { useAppStore } from '@/store'

const CTRL_B = '\x02'

type ClaudeBackgroundTarget = { ptyId: string; surface: 'chat' | 'terminal' }

/** macOS and a remapped sidebar leave this chord to the page: xterm sends its own, the chat needs it forwarded. */
export function isBareCtrlB(input: {
  code?: string
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
  shiftKey?: boolean
}): boolean {
  return (
    input.code === 'KeyB' &&
    input.ctrlKey === true &&
    !input.metaKey &&
    !input.altKey &&
    !input.shiftKey
  )
}

/** The working Claude that owns the focused chat or terminal; null keeps Ctrl+B for the sidebar. */
export function claudeBackgroundTarget(target: EventTarget | null): ClaudeBackgroundTarget | null {
  if (!(target instanceof HTMLElement)) {
    return null
  }
  const chat = target.closest<HTMLElement>('[data-native-chat-root]')
  if (chat) {
    const ptyId = chat.dataset.claudeBackgroundPtyId
    return ptyId ? { ptyId, surface: 'chat' } : null
  }
  if (!target.classList.contains('xterm-helper-textarea')) {
    return null
  }
  const pane = target.closest<HTMLElement>('.pane[data-leaf-id]')
  const tabId = pane?.closest<HTMLElement>('[data-terminal-tab-id]')?.dataset.terminalTabId
  const ptyId = pane?.dataset.ptyId
  if (!pane || !tabId || !ptyId) {
    return null
  }
  const status = useAppStore.getState().agentStatusByPaneKey[`${tabId}:${pane.dataset.leafId}`]
  return status?.agentType === 'claude' && status.state === 'working'
    ? { ptyId, surface: 'terminal' }
    : null
}

/** Claude Code moves its running command to the background on Ctrl+B; false when no working Claude has focus. */
export function sendClaudeToBackground(target: EventTarget | null): boolean {
  const claude = claudeBackgroundTarget(target)
  if (!claude || !sendRuntimePtyInput(claude.ptyId, CTRL_B, 'driving')) {
    return false
  }
  if (claude.surface === 'chat') {
    toast(
      translate(
        'fork.native.sentToBackground',
        'Pedi ao Claude para passar o comando para segundo plano.'
      )
    )
  }
  return true
}

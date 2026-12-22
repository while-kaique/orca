import { useEffect, useState } from 'react'
import { callRuntimeRpc } from '@/runtime/runtime-rpc-client'
import type { RuntimeTerminalRead } from '../../../../shared/runtime-terminal-contracts'
import type { InteractivePromptCard } from '../../../../shared/native-chat/input/native-chat-interactive-prompt'
import { readClaudeTerminalPrompt } from '../../../../shared/native-chat/input/native-chat-terminal-dialog'
import { sendRuntimePtyInput } from '@/runtime/runtime-terminal-inspection'
import {
  disarmNativeChatModelSwitchConfirm,
  findModelSwitchYesOption,
  isNativeChatModelSwitchConfirmArmed
} from './native-chat-model-switch-confirm'

const POLL_MS = 1500
const OPEN_PANEL_POLL_MS = 250

/** Fork: Claude draws its dialogs and panels (`Switch model?`, `/effort`) only in the terminal, with no hook, and opens
 *  them mid-turn too. Read them off the screen in any state, so the chat shows them; a model switch the person just
 *  asked for with `/model <name>` is answered "yes" for them. */
export function useNativeChatTerminalDialogCard({
  paneKey,
  agent,
  hasCard,
  isVisible,
  targetPtyId
}: {
  paneKey: string
  agent: string
  hasCard: boolean
  isVisible: boolean
  targetPtyId?: string | null
}): InteractivePromptCard {
  const [card, setCard] = useState<InteractivePromptCard>(null)
  const active = agent === 'claude' && !hasCard
  const panelOpen = card?.kind === 'approval' && card.approval.terminalPanel !== undefined
  useEffect(() => {
    if (!active) {
      setCard(null)
      return
    }
    let cancelled = false
    let reading = false
    const read = async (): Promise<void> => {
      const confirming = Boolean(targetPtyId && isNativeChatModelSwitchConfirmArmed(targetPtyId))
      if (reading || (!isVisible && !confirming)) {
        return
      }
      reading = true
      try {
        const { terminal } = await callRuntimeRpc<{ terminal: { handle: string } }>(
          { kind: 'local' },
          'terminal.resolvePane',
          { paneKey }
        )
        const result = await callRuntimeRpc<{ terminal: RuntimeTerminalRead }>(
          { kind: 'local' },
          'terminal.read',
          { terminal: terminal.handle, screen: true }
        )
        if (result.terminal.source === 'screen-unavailable') {
          return
        }
        const approval = readClaudeTerminalPrompt(result.terminal.tail)
        if (approval && targetPtyId && isNativeChatModelSwitchConfirmArmed(targetPtyId)) {
          const aboutModel = /model|modelo/i.test(`${approval.title}
${approval.description ?? ''}`)
          const yes = findModelSwitchYesOption(approval.options.map((option) => option.label))
          if (aboutModel && yes !== -1) {
            disarmNativeChatModelSwitchConfirm(targetPtyId)
            sendRuntimePtyInput(targetPtyId, approval.options[yes]!.send, 'driving')
            if (!cancelled) {
              setCard(null)
            }
            return
          }
        }
        if (!cancelled) {
          setCard((previous) => {
            const next = approval ? ({ kind: 'approval', approval } as const) : null
            return JSON.stringify(previous) === JSON.stringify(next) ? previous : next
          })
        }
      } catch {
        // The terminal may not be resolvable yet; the next poll retries.
      } finally {
        reading = false
      }
    }
    void read()
    const timer = setInterval(() => void read(), panelOpen ? OPEN_PANEL_POLL_MS : POLL_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [active, isVisible, panelOpen, paneKey, targetPtyId])
  return active ? card : null
}

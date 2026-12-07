import { useEffect, useState } from 'react'
import { useAppStore } from '../../store'
import { callRuntimeRpc } from '@/runtime/runtime-rpc-client'
import type { RuntimeTerminalRead } from '../../../../shared/runtime-terminal-contracts'
import type { InteractivePromptCard } from '../../../../shared/native-chat/input/native-chat-interactive-prompt'
import { parseClaudeTerminalDialog } from '../../../../shared/native-chat/input/native-chat-terminal-dialog'
import { sendRuntimePtyInput } from '@/runtime/runtime-terminal-inspection'
import {
  disarmNativeChatModelSwitchConfirm,
  findModelSwitchYesOption,
  isNativeChatModelSwitchConfirmArmed
} from './native-chat-model-switch-confirm'

const POLL_MS = 1500

/** Fork: Claude draws some dialogs (`Switch model?`) only in the terminal, with no hook, so the pane often still reads
 *  `done`. Read them off the screen whenever Claude is not mid-turn, so the chat shows them with their options; a model
 *  switch the person just asked for with `/model <name>` is answered "yes" for them. */
export function useNativeChatTerminalDialogCard({
  paneKey,
  agent,
  hasCard,
  targetPtyId
}: {
  paneKey: string
  agent: string
  hasCard: boolean
  targetPtyId?: string | null
}): InteractivePromptCard {
  const working = useAppStore((s) => s.agentStatusByPaneKey[paneKey]?.state === 'working')
  const [card, setCard] = useState<InteractivePromptCard>(null)
  const active = agent === 'claude' && !working && !hasCard
  useEffect(() => {
    if (!active) {
      setCard(null)
      return
    }
    let cancelled = false
    const read = async (): Promise<void> => {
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
        const approval = parseClaudeTerminalDialog(result.terminal.tail)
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
      }
    }
    void read()
    const timer = setInterval(() => void read(), POLL_MS)
    return () => {
      cancelled = true
      clearInterval(timer)
    }
  }, [active, paneKey, targetPtyId])
  return active ? card : null
}

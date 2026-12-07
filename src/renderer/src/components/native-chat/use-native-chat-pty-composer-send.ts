import { readNativeChatComposerDraft } from './native-chat-composer-draft-store'
import { serializeNativeChatAgentReferences } from './native-chat-agent-reference-send'
import {
  admitNativeChatPastedText,
  resolveNativeChatPastedText
} from './native-chat-composer-pasted-text-references'
import { useCallback, type Dispatch, type SetStateAction } from 'react'
import type { AgentType } from '../../../../shared/agent-status/contracts/agent-status-types'
import type { NativeChatLaunchDraft } from '@/lib/native-chat-launch-prompt'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '../../store/index'
import { emitNativeChatMessageSent } from '@/lib/native-chat-telemetry'
import {
  sendNativeChatBashCommand,
  sendNativeChatMessage,
  sendNativeChatTypedCommand,
  resubmitNativeChatHeldDraft,
  submitNativeChatPrompt,
  type NativeChatSendHandle
} from './native-chat-runtime-send'
import {
  armNativeChatModelSwitchConfirm,
  isNativeChatModelSwitchCommand
} from './native-chat-model-switch-confirm'
import { sendNativeChatMessageWithImageAttachments } from './native-chat-runtime-image-send'
import { resolveNativeChatLaunchDraftSend } from './native-chat-launch-draft-send'
import {
  nativeChatComposerTargetIsRemote,
  type NativeChatResolvedTarget
} from './native-chat-composer-target'
import { isSlashCommandDraft } from '../../../../shared/native-chat/input/native-chat-slash-commands'
import type { NativeChatPickerState } from './use-native-chat-picker-state'
import type { NativeChatSendLifecycle } from './use-native-chat-send-lifecycle'
import type { NativeChatPtySessionOptionsSurface } from '../../../../shared/native-chat/input/native-chat-pty-session-options'
import type { NativeChatOptimisticSendOutcome } from './native-chat-composer-types'
import {
  answerNativeChatCommandInComposer,
  type NativeChatLocalCommandAnswer
} from './use-native-chat-local-command-answer'

export function useNativeChatPtyComposerSend(args: {
  agent: AgentType
  draft: string
  draftScopeKey: string
  imageAttachments: readonly { path: string }[]
  disabled: boolean
  isDispatchingSessionOption: boolean
  launchDraft?: NativeChatLaunchDraft | null
  launchDraftResolved: boolean
  readTerminalDraft?: () => string | null
  resolveTarget: () => NativeChatResolvedTarget | null
  classifySend: NativeChatPickerState['classifySend']
  onOptimisticSend?: (text: string, imagePaths?: string[], recovery?: boolean) => string | undefined
  optimisticSendOutcome?: NativeChatOptimisticSendOutcome
  onSlashCommand?: (command: string, output?: string) => void
  answerCommandLocally?: NativeChatLocalCommandAnswer
  onSubmitted?: () => void
  sessionOptionsSurface: NativeChatPtySessionOptionsSurface | null
  openModelPicker?: () => boolean
  terminalTabId: string
  trackPendingSend: NativeChatSendLifecycle['trackPendingSend']
  setDraft: (value: string) => void
  setCaret: Dispatch<SetStateAction<number>>
  clearSkillOrigin: () => void
  clearImageAttachments: () => void
  setNotice: (notice: string | null) => void
}): (retry?: { text: string; imagePaths?: string[] }) => boolean {
  return useCallback(
    (retry) => {
      let text = retry?.text ?? args.draft
      const imagePaths =
        retry?.imagePaths ??
        (retry ? [] : args.imageAttachments.map((attachment) => attachment.path))
      if ((text.trim() === '' && imagePaths.length === 0) || args.disabled) {
        return false
      }
      // Why: keep option-command and prompt writes from interleaving on the PTY input line.
      if (args.isDispatchingSessionOption) {
        return false
      }
      const target = args.resolveTarget()
      if (!target) {
        return false
      }
      const classification = retry ? 'chat' : args.classifySend(text)
      if (classification === 'command' && answerNativeChatCommandInComposer(args)) {
        return false
      }
      if (!admitNativeChatPastedText(args.draftScopeKey, text, args.setNotice)) {
        return false
      }
      const submitted = readNativeChatComposerDraft(args.draftScopeKey)
      text = retry
        ? resolveNativeChatPastedText(args.draftScopeKey, text)
        : serializeNativeChatAgentReferences(text, submitted.document, submitted.pastedTextFiles)
      const { sendOptions: launchSendOptions } = resolveNativeChatLaunchDraftSend({
        launchDraft: args.launchDraft,
        launchDraftResolved: args.launchDraftResolved,
        agent: args.agent,
        readInputLine: () => args.readTerminalDraft?.()
      })
      if (launchSendOptions.clearInput === null) {
        args.setNotice(translate('components.native-chat.messageNotSent', 'Message not sent'))
        return false
      }
      let pendingId: string | undefined
      const sendOptions =
        args.agent === 'claude' && classification === 'chat'
          ? {
              ...launchSendOptions,
              onWriteRejected: () => {
                if (pendingId) {
                  args.optimisticSendOutcome?.reject(pendingId)
                }
              },
              onWriteUnconfirmed: () => {
                if (pendingId) {
                  args.optimisticSendOutcome?.holdUnconfirmed(pendingId)
                }
              }
            }
          : launchSendOptions
      let pendingHandle: NativeChatSendHandle | null = null
      const bashCommand =
        args.agent === 'claude' && classification === 'chat' && imagePaths.length === 0
          ? /^\s*!\s*(\S[\s\S]*)$/.exec(text)?.[1]
          : undefined
      // Why: slash-like text must not silently drop its attached images.
      if (bashCommand !== undefined) {
        text = `!${bashCommand}`
        pendingHandle = sendNativeChatBashCommand(target.ptyId, bashCommand, sendOptions)
      } else if (classification !== 'chat' && imagePaths.length === 0) {
        pendingHandle =
          args.agent === 'codex' && isSlashCommandDraft(text)
            ? sendNativeChatTypedCommand(target.ptyId, text, launchSendOptions)
            : sendNativeChatMessage(target.ptyId, text, sendOptions)
        if (args.agent === 'claude') {
          watchHeldDraft(args, target.ptyId, text, pendingHandle)
          if (isNativeChatModelSwitchCommand(text)) {
            armNativeChatModelSwitchConfirm(target.ptyId)
          }
        }
      } else if (imagePaths.length > 0) {
        pendingHandle = sendNativeChatMessageWithImageAttachments(
          args.agent,
          target.ptyId,
          text,
          imagePaths,
          sendOptions
        )
      } else if (text.trim().length > 0) {
        pendingHandle = sendNativeChatMessage(target.ptyId, text, sendOptions)
        watchHeldDraft(args, target.ptyId, text, pendingHandle)
      } else {
        submitNativeChatPrompt(target.ptyId)
      }
      if (classification !== 'chat') {
        if (pendingHandle) {
          args.trackPendingSend(pendingHandle)
        }
        if (classification === 'command') {
          args.onSlashCommand?.(text.trim())
          args.sessionOptionsSurface?.recordOutgoingCommand(text.trim())
        } else if (classification === 'unknown-token') {
          // Fork: a slash the catalog doesn't know ("/opus") used to vanish; say what was sent.
          const token = text.trim().split(/\s/, 1)[0] ?? text.trim()
          args.onSlashCommand?.(
            text.trim(),
            translate(
              'fork.native.unknownCommand',
              'Enviei {{command}}, mas esse comando não existe na lista. Se nada mudou, ele não existe (para trocar de modelo use /model).',
              { command: token }
            )
          )
        }
      } else {
        pendingId = args.onOptimisticSend?.(text, imagePaths, retry !== undefined)
        if (pendingHandle) {
          args.trackPendingSend(pendingHandle, pendingId)
          if (retry && pendingId) {
            const id = pendingId
            void pendingHandle.outcome?.then((outcome) => {
              if (outcome === 'not-submitted') {
                args.optimisticSendOutcome?.reject(id)
              } else if (outcome === 'uncertain') {
                args.optimisticSendOutcome?.holdUnconfirmed(id)
              }
            })
          }
        }
      }
      emitNativeChatMessageSent({
        agent: args.agent,
        runtime: nativeChatComposerTargetIsRemote(target.ptyId) ? 'remote' : 'local'
      })
      args.onSubmitted?.()
      if (!retry) {
        args.setDraft('')
        args.setCaret(0)
        args.clearSkillOrigin()
        args.clearImageAttachments()
        args.setNotice(null)
        useAppStore.getState().clearNativeChatLaunchDraft(args.terminalTabId)
      }
      return true
    },
    [args]
  )
}

/** Fork: Claude may keep the sent text typed in its input (Enter taken as a line break); press Enter again if so. */
function watchHeldDraft(
  args: { agent: AgentType; readTerminalDraft?: () => string | null },
  ptyId: string,
  text: string,
  handle: NativeChatSendHandle
): void {
  const readDraft = args.readTerminalDraft
  if (args.agent !== 'claude' || !readDraft) {
    return
  }
  const outcome = handle.outcome ?? handle.settled?.then(() => 'submitted' as const)
  void outcome?.then((result) => {
    if (result !== 'not-submitted') {
      resubmitNativeChatHeldDraft(ptyId, text, readDraft)
    }
  })
}

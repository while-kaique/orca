import {
  type NativeChatPtySubmissionOutcome,
  cancelNativeChatPtySends,
  enqueueNativeChatPtySend,
  resetNativeChatPtySendQueuesForTests,
  waitForNativeChatPtyIdle
} from './native-chat-pty-send-queue'
import { sendNativeChatObservedWrites } from './native-chat-observed-send'
import { sendRuntimePtyInput } from '@/runtime/runtime-terminal-inspection'
import { sendRuntimePtyInputVerified } from '@/runtime/runtime-terminal-verified-input'
import type { AskAnswerKeyGroup } from '../../../../shared/native-chat/input/native-chat-ask-answer'
import {
  clearConfirmDurationMs,
  clearThenWrite,
  clearUnsubmittedAgentInput,
  type NativeChatSendOptions
} from './native-chat-input-clear'
import {
  NATIVE_CHAT_ADVANCE_BUFFER_MS,
  NATIVE_CHAT_QUESTION_STEP_MS,
  NATIVE_CHAT_SUBMIT_DELAY_MS
} from '../../../../shared/native-chat/input/native-chat-answer-stepping'
import {
  buildNativeChatPasteBytes,
  NATIVE_CHAT_SUBMIT
} from '../../../../shared/native-chat/input/native-chat-paste-bytes'
import {
  getTerminalPasteIngestMs,
  isHeldAgentPromptDraft
} from '../../../../shared/agent-launch/startup/agent-prompt-injection'
import { getTerminalInputByteLength } from '../../../../shared/terminal/input/terminal-input'
import {
  AGENT_TUI_COMMAND_KEY_INTERVAL_MS,
  typeAgentTuiCommand
} from '../../../../shared/agent-launch/startup/agent-tui-command-typing'
// Runtime send for native chat: clear any unsubmitted TUI line, write the framed
// body, then Enter as a SEPARATE delayed pty write. Kept apart from the pure
// byte builders in native-chat-send.ts so those stay IO-free and unit-testable.

export { NATIVE_CHAT_ADVANCE_BUFFER_MS, NATIVE_CHAT_QUESTION_STEP_MS, NATIVE_CHAT_SUBMIT_DELAY_MS }
export { resetNativeChatPtySendQueuesForTests }

/** Cancellation suppresses remaining scheduled writes and is safe after completion. */
export type NativeChatSendHandle = {
  cancel: (keepInput?: boolean) => void
  /** Time after which every scheduled write has fired and the handle can drop. */
  settleAfterMs: number
  /** Actual completion, which can outlive the nominal schedule if the renderer stalls. */
  settled?: Promise<void>
  outcome?: Promise<NativeChatPtySubmissionOutcome>
}

/** Serialize clear/body/delayed Enter per PTY; a CR sharing the paste write can be swallowed. */
/** Fork: Claude enters bash mode only on a typed leading `!` (a pasted one stays prose), so type it, then paste the command. */
export function sendNativeChatBashCommand(
  ptyId: string,
  command: string,
  options: NativeChatSendOptions
): NativeChatSendHandle {
  return sendNativeChatObservedWrites(
    ptyId,
    [
      { data: '!', delayBeforeMs: 0 },
      { data: buildNativeChatPasteBytes(command), delayBeforeMs: NATIVE_CHAT_SUBMIT_DELAY_MS },
      { data: NATIVE_CHAT_SUBMIT, delayBeforeMs: NATIVE_CHAT_SUBMIT_DELAY_MS }
    ],
    options
  )
}

/** Fork: Enter waits for the host to ingest the body; a long paste on Windows ConPTY outlasts the flat 500 ms. */
function nativeChatSubmitDelayMs(body: string): number {
  const platform: NodeJS.Platform =
    typeof navigator !== 'undefined' && navigator.userAgent.includes('Windows') ? 'win32' : 'linux'
  const ingestMs = getTerminalPasteIngestMs(platform, getTerminalInputByteLength(body))
  // Short messages keep the flat gap; only a paste whose ingest is noticeable pushes Enter later.
  return NATIVE_CHAT_SUBMIT_DELAY_MS + (ingestMs >= 50 ? ingestMs : 0)
}

const HELD_DRAFT_CHECK_MS = 900
const HELD_DRAFT_MAX_RESUBMITS = 2

/** Fork: Claude sometimes takes the Enter as a line break (busy TUI, slow ingest) and the message sits typed in the
 *  terminal while the chat says it was sent. After the send settles, read the terminal input line; while it still
 *  holds exactly our text, press Enter again. Never touches a draft that is not ours. */
export function resubmitNativeChatHeldDraft(
  ptyId: string,
  text: string,
  readDraft: () => string | null | undefined,
  attempt = 0
): void {
  if (attempt >= HELD_DRAFT_MAX_RESUBMITS || text.trim() === '') {
    return
  }
  setTimeout(() => {
    const draft = readDraft() ?? undefined
    if (!isHeldAgentPromptDraft(draft, text, 1 + attempt)) {
      return
    }
    sendRuntimePtyInput(ptyId, NATIVE_CHAT_SUBMIT, 'driving')
    resubmitNativeChatHeldDraft(ptyId, text, readDraft, attempt + 1)
  }, HELD_DRAFT_CHECK_MS)
}

export function sendNativeChatMessage(
  ptyId: string,
  text: string,
  options?: NativeChatSendOptions
): NativeChatSendHandle {
  const submitDelayMs = nativeChatSubmitDelayMs(buildNativeChatPasteBytes(text))
  if (options?.onWriteRejected || options?.onDeliverySettled) {
    return sendNativeChatObservedWrites(
      ptyId,
      [
        { data: buildNativeChatPasteBytes(text), delayBeforeMs: 0 },
        { data: NATIVE_CHAT_SUBMIT, delayBeforeMs: submitDelayMs }
      ],
      options
    )
  }
  return enqueueNativeChatPtySend(
    ptyId,
    submitDelayMs + clearConfirmDurationMs(options),
    ({ isCancelled, delay, markSubmitted, markWriteStarted }) => {
      if (isCancelled()) {
        return
      }
      clearThenWrite(
        ptyId,
        options,
        delay,
        () => {
          if (isCancelled()) {
            return
          }
          markWriteStarted()
          sendRuntimePtyInput(ptyId, buildNativeChatPasteBytes(text), 'driving')
          // Measure the Enter delay from the actual body write so renderer stalls cannot collapse the gap.
          delay(submitDelayMs, () => {
            sendRuntimePtyInput(ptyId, NATIVE_CHAT_SUBMIT, 'driving')
            markSubmitted()
          })
        },
        markSubmitted
      )
    },
    {
      onCancelUnsubmitted: () => clearUnsubmittedAgentInput(ptyId, options)
    }
  )
}

function waitForNativeChatSubmit(signal?: AbortSignal): Promise<boolean> {
  if (signal?.aborted) {
    return Promise.resolve(false)
  }
  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | null = null
    const finish = (completed: boolean): void => {
      if (timer === null) {
        return
      }
      clearTimeout(timer)
      timer = null
      signal?.removeEventListener('abort', onAbort)
      resolve(completed)
    }
    const onAbort = (): void => finish(false)
    timer = setTimeout(() => finish(true), NATIVE_CHAT_SUBMIT_DELAY_MS)
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

/** Cancel and await chat sends before verified commands; delayed Enter or pre-clear could disrupt model confirmation. */
export async function sendNativeChatMessageVerified(
  ptyId: string,
  text: string,
  signal?: AbortSignal
): Promise<boolean> {
  cancelNativeChatPtySends(ptyId)
  await waitForNativeChatPtyIdle(ptyId)
  if (signal?.aborted) {
    return false
  }

  // Await remote/SSH body acceptance so Enter cannot race it while model-change observers are armed.
  const bodyAccepted = await sendRuntimePtyInputVerified(
    ptyId,
    buildNativeChatPasteBytes(text),
    'driving'
  )
  if (!bodyAccepted || signal?.aborted || !(await waitForNativeChatSubmit(signal))) {
    return false
  }
  return sendRuntimePtyInputVerified(ptyId, NATIVE_CHAT_SUBMIT, 'driving')
}

export async function typeNativeChatCommand(
  ptyId: string,
  command: string,
  signal?: AbortSignal
): Promise<boolean> {
  cancelNativeChatPtySends(ptyId)
  await waitForNativeChatPtyIdle(ptyId)
  const outcome = await typeAgentTuiCommand({
    command,
    signal,
    write: async (key) =>
      (await sendRuntimePtyInputVerified(ptyId, key, 'driving')) ? 'accepted' : 'rejected'
  })
  return outcome === 'accepted'
}

export function sendNativeChatTypedCommand(
  ptyId: string,
  command: string,
  /** A seeded draft's clear, confirmed like a message send's; the command's own Ctrl+U reaches one line. */
  options?: Pick<NativeChatSendOptions, 'clearInput' | 'confirmCleared'>
): NativeChatSendHandle {
  const controller = new AbortController()
  return enqueueNativeChatPtySend(
    ptyId,
    (command.length + 1) * AGENT_TUI_COMMAND_KEY_INTERVAL_MS + clearConfirmDurationMs(options),
    ({ isCancelled, delay, markSubmitted }) => {
      const finish = (outcome: 'accepted' | 'rejected' | 'unknown'): void => {
        if (!isCancelled() && outcome !== 'accepted') {
          clearUnsubmittedAgentInput(ptyId)
        }
        markSubmitted()
      }
      const typeCommand = (): void => {
        void typeAgentTuiCommand({
          command,
          signal: controller.signal,
          write: async (key) => {
            if (isCancelled()) {
              return 'rejected'
            }
            return (await sendRuntimePtyInputVerified(ptyId, key, 'driving'))
              ? 'accepted'
              : 'rejected'
          }
        }).then(finish, () => finish('rejected'))
      }
      if (options?.clearInput !== undefined && options.clearInput !== '') {
        clearThenWrite(ptyId, options, delay, typeCommand, markSubmitted)
      } else {
        typeCommand()
      }
    },
    {
      onCancelUnsubmitted: () => {
        controller.abort()
        clearUnsubmittedAgentInput(ptyId)
      }
    }
  )
}

export function submitNativeChatPrompt(ptyId: string): void {
  sendRuntimePtyInput(ptyId, NATIVE_CHAT_SUBMIT, 'driving')
}

/** Space AskUserQuestion keystroke groups so the TUI selector applies each before the next. */
export function sendNativeChatAskAnswer(
  ptyId: string,
  groups: AskAnswerKeyGroup[],
  onSettled?: (delivered: boolean) => void
): NativeChatSendHandle {
  if (groups.length === 0) {
    return { cancel: () => {}, settleAfterMs: 0 }
  }
  return sendNativeChatObservedWrites(
    ptyId,
    groups.map((group, index) => ({
      data: 'raw' in group ? group.raw : buildNativeChatPasteBytes(group.text),
      delayBeforeMs: index === 0 ? 0 : NATIVE_CHAT_QUESTION_STEP_MS
    })),
    {
      clearInput: '',
      stopOnUnconfirmed: !!onSettled,
      settleDelayMs: NATIVE_CHAT_SUBMIT_DELAY_MS,
      onDeliverySettled: onSettled
    }
  )
}

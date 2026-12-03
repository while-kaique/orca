import { useState } from 'react'
import { translate } from '@/i18n/i18n'
import { renderCanvasMarkdown } from './canvas-chats-markdown'
import { clipPeekPrompt } from './canvas-chat-peek-messages'
import { PEEK_GIST_CHARS, replyGist, replyQuestion, sinceLabel } from './canvas-chat-gist'
import type { LaunchStep } from './canvas-chat-launch-mask'
import { CanvasChatWakingLine } from './CanvasChatWakingLine'

/**
 * The hover peek of a closed card: a short status card, not the whole reply. What the user asked, where Claude
 * is in a few lines (its question in red when it waits on the user), and how long ago.
 */
export function CanvasChatPeekBody({
  prompt,
  reply,
  summary,
  waitingOnUser,
  since,
  asleep,
  wakingStep
}: {
  prompt: string | undefined
  reply: string
  /** Haiku's headline of the reply, when it exists. */
  summary: string | null
  waitingOnUser: boolean
  /** When the chat's current state started; null when not known. */
  since: number | null
  asleep: boolean
  wakingStep: LaunchStep | null
}): React.JSX.Element {
  // The peek mounts fresh on every hover, so the moment it opened is a good enough 'now'.
  const [openedAt] = useState(() => Date.now())
  const asked = clipPeekPrompt(prompt)
  const gist = replyGist(reply, PEEK_GIST_CHARS)
  const question = waitingOnUser ? replyQuestion(reply) : null
  return (
    <div className="cc-peek-body">
      {wakingStep !== null ? <CanvasChatWakingLine step={wakingStep} /> : null}
      {asked ? (
        <div className="cc-peek-row">
          <span className="cc-peek-label">{translate('fork.canvas.peekAsked', 'Você pediu')}</span>
          <div className="cc-peek-prompt">{asked}</div>
        </div>
      ) : null}
      {summary || gist ? (
        <div className="cc-peek-row">
          <span className="cc-peek-label">Claude</span>
          {summary ? <div className="cc-peek-headline">{renderCanvasMarkdown(summary)}</div> : null}
          {gist && gist !== question ? (
            <div className="cc-peek-reply">{renderCanvasMarkdown(gist)}</div>
          ) : null}
        </div>
      ) : null}
      {question ? (
        <div className="cc-peek-row cc-peek-ask">
          <span className="cc-peek-label">
            {translate('fork.canvas.peekNeedsYou', 'Precisa de você')}
          </span>
          <div className="cc-peek-question">{renderCanvasMarkdown(question)}</div>
        </div>
      ) : null}
      {!asked && !summary && !gist && wakingStep === null ? (
        <div className="cc-line-empty">
          {asleep
            ? translate(
                'fork.canvas.peekAsleep',
                'Chat dormindo desde que o Orca reabriu. Clique para acordar.'
              )
            : translate('fork.canvas.noText', 'sem mensagens ainda')}
        </div>
      ) : null}
      {since !== null ? <div className="cc-peek-since">{sinceLabel(since, openedAt)}</div> : null}
    </div>
  )
}

import { CanvasChatContextMeter } from './CanvasChatContextMeter'
import { CanvasChatModel } from './CanvasChatHierarchyBadges'
import { CanvasChatStatusIcon } from './CanvasChatStatusIcon'
import { chatLookLabel, type ChatLook } from './canvas-chat-status-look'
import type { CanvasChat } from './canvas-chats-layout'

/**
 * Fork: a free chat on the flowchart, closed (04/12, option D). Its status is the icon in the colored circle; beside
 * it the chat's name, how full its context is and its model. No message text: clicking opens the chat.
 */
export function CanvasChatPill({
  chat,
  look,
  wakeStep
}: {
  chat: CanvasChat
  look: ChatLook
  /** The waking's step (1 to 3) when known; null while launching or not waking. */
  wakeStep: number | null
}): React.JSX.Element {
  const label = chatLookLabel(look)
  return (
    <div className="cc-pill-chat" title={`${chat.title} · ${label}`}>
      <span className="cc-look" data-look={look} role="img" aria-label={label}>
        <CanvasChatStatusIcon look={look} size={22} />
      </span>
      <div className="cc-pill-text">
        <b>{chat.title}</b>
        <div className="cc-pill-meta">
          <CanvasChatContextMeter transcriptPath={chat.transcriptPath} />
          <CanvasChatModel chat={chat} />
        </div>
      </div>
      {look === 'wake' ? (
        <span className="cc-look-dots" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <i
              key={n}
              data-done={wakeStep !== null && n < wakeStep ? '' : undefined}
              data-now={wakeStep === null || n === wakeStep ? '' : undefined}
            />
          ))}
        </span>
      ) : null}
    </div>
  )
}

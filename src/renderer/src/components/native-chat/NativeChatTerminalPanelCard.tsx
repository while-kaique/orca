import { useRef } from 'react'
import { SquareTerminal } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  chatTerminalPanelKeyFromEvent,
  type ChatTerminalPanel
} from '../../../../shared/native-chat/input/native-chat-terminal-panel'
import { useNativeChatPromptCardFocus } from './use-native-chat-prompt-card-focus'

/** Fork: a live view of a panel Claude only draws in the terminal; keys and footer buttons drive the real one. */
export function NativeChatTerminalPanelCard({
  title,
  panel,
  onKey,
  shouldFocus = false
}: {
  title: string
  panel: ChatTerminalPanel
  /** Write the key's bytes to the agent's terminal. */
  onKey: (bytes: string) => void
  shouldFocus?: boolean
}): React.JSX.Element {
  const cardRef = useRef<HTMLDivElement>(null)
  useNativeChatPromptCardFocus(cardRef, shouldFocus)

  return (
    <div className="min-h-0 shrink overflow-hidden bg-chat-pane">
      <div className="mx-auto flex h-full min-h-0 max-h-full w-full max-w-(--chat-content-max-width) px-3 pt-2 pb-1 sm:px-4">
        <div
          ref={cardRef}
          data-native-chat-prompt-card-focus={shouldFocus || undefined}
          data-native-chat-typing-redirect-ignore="true"
          data-native-chat-terminal-panel="true"
          role="group"
          aria-label={title}
          tabIndex={-1}
          onKeyDown={(event) => {
            const bytes = event.nativeEvent.isComposing
              ? null
              : chatTerminalPanelKeyFromEvent(event, panel)
            if (bytes !== null) {
              event.preventDefault()
              event.stopPropagation()
              onKey(bytes)
            }
          }}
          className="flex min-h-0 w-full flex-1 flex-col gap-2 overflow-hidden rounded-lg border border-input bg-card px-4 py-3 shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex shrink-0 items-center gap-2">
            <SquareTerminal className="size-4 shrink-0 text-muted-foreground" />
            <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{title}</p>
          </div>
          <div className="min-h-0 max-h-80 shrink overflow-auto font-mono text-xs whitespace-pre text-muted-foreground scrollbar-sleek">
            {panel.lines.map((line, index) => (
              <div
                key={index}
                className={cn(
                  'w-max min-w-full rounded-sm px-1',
                  /^\s*❯/u.test(line) && 'bg-accent text-accent-foreground'
                )}
              >
                {line || ' '}
              </div>
            ))}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2">
            {panel.hints.map((hint) => (
              <div key={hint.action} className="flex items-center gap-1">
                {hint.keys.map((key, index) => (
                  <Button
                    key={key.cap}
                    type="button"
                    size="xs"
                    variant={key.cap.toLowerCase() === 'enter' ? 'default' : 'outline'}
                    // The panel takes Tab itself, and every button here is also a key.
                    tabIndex={-1}
                    aria-label={`${key.cap} ${hint.action}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => onKey(key.send)}
                  >
                    <span>{key.cap}</span>
                    {index === hint.keys.length - 1 ? (
                      <span className="font-normal">{hint.action}</span>
                    ) : null}
                  </Button>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

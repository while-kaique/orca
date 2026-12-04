import { CanvasChatStatusIcon } from './CanvasChatStatusIcon'
import { chatLookLabel, type ChatLook } from './canvas-chat-status-look'

const LEGEND_ORDER: readonly ChatLook[] = [
  'work',
  'done',
  'seen',
  'wait',
  'idle',
  'susp',
  'bg',
  'team',
  'wake'
]

/** Fork: the flowchart's key, one entry per state, with the icon the chat's pill shows (04/12, option D). */
export function CanvasChatsLegend(): React.JSX.Element {
  return (
    <div className="cc-legend" onPointerDown={(e) => e.stopPropagation()}>
      {LEGEND_ORDER.map((look) => (
        <span key={look} className="cc-legend-look">
          <span className="cc-look" data-look={look}>
            <CanvasChatStatusIcon look={look} size={12} />
          </span>
          {chatLookLabel(look)}
        </span>
      ))}
    </div>
  )
}

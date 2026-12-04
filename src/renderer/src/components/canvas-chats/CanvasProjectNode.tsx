import { useRef, useState } from 'react'
import { Palette, Plus } from 'lucide-react'
import { DEFAULT_REPO_BADGE_COLOR, REPO_COLORS } from '../../../../shared/repo-badge-color'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import { openPcDeskChatInRepo } from '../sidebar/pc-desk-switcher/launch-pc-desk-chat'
import type { CanvasBox, CanvasChat, CanvasProject } from './canvas-chats-layout'
import { useFitText } from './canvas-chat-fit-text'
import { CanvasProjectClose } from './CanvasProjectClose'
import { CanvasChatStatusIcon } from './CanvasChatStatusIcon'
import { chatLook, chatLookLabel } from './canvas-chat-status-look'

export const STATUS_LABEL: Record<CanvasChat['status'], string> = {
  idle: translate('fork.canvas.statusIdle', 'parado'),
  working: translate('fork.canvas.statusWorking', 'trabalhando'),
  monitoring: translate('fork.canvas.statusMonitoring', 'em segundo plano'),
  unseen: translate('fork.canvas.statusUnseen', 'terminou'),
  seen: translate('fork.canvas.statusSeen', 'visto'),
  waiting: translate('fork.canvas.statusWaiting', 'precisa de você'),
  team: translate('fork.canvas.statusTeam', 'aguardando equipe'),
  suspended: translate('fork.canvas.statusSuspended', 'suspenso')
}

export function ProjectNode({
  project,
  box,
  onDragStart
}: {
  project: CanvasProject
  box: CanvasBox
  onDragStart: (e: React.PointerEvent) => void
}): React.JSX.Element {
  const [pickingColor, setPickingColor] = useState(false)
  const setColor = (badgeColor: string): void => {
    void useAppStore.getState().updateRepo(project.id, { badgeColor })
    setPickingColor(false)
  }
  const count = (s: CanvasChat['status']): number =>
    project.chats.filter((c) => c.status === s).length
  const addChat = (): void => {
    const repo = useAppStore.getState().repos.find((r) => r.id === project.id)
    if (!repo) {
      return
    }
    openPcDeskChatInRepo(repo)
    // Opening the chat activates its workspace; stay on the flowchart.
    if (useAppStore.getState().activeView !== 'canvas') {
      useAppStore.getState().openCanvasPage()
    }
  }
  const agents = project.chats.reduce((n, c) => n + c.agents.length, 0)
  const projectNameRef = useRef<HTMLSpanElement>(null)
  useFitText(projectNameRef, project.name, 1, '')
  return (
    <div
      className="cc-node cc-project"
      style={
        {
          left: box.x,
          top: box.y,
          width: box.w,
          // The lines start at the box's bottom edge: the drawn card is exactly that tall.
          height: box.h,
          '--cc-pc': project.color
        } as React.CSSProperties
      }
      onPointerDown={onDragStart}
    >
      <CanvasProjectClose project={project} />
      <div className="cc-project-actions" onPointerDown={(e) => e.stopPropagation()}>
        <button
          className="cc-head-button"
          title={translate('fork.canvas.projectColor', 'Cor do projeto')}
          onClick={() => setPickingColor((v) => !v)}
        >
          <Palette size={14} />
        </button>
        <button
          className="cc-head-button"
          title={translate('fork.canvas.newChat', 'Novo chat neste projeto')}
          onClick={addChat}
        >
          <Plus size={14} />
        </button>
      </div>
      {pickingColor ? (
        <div className="cc-swatches" onPointerDown={(e) => e.stopPropagation()}>
          {REPO_COLORS.filter((c) => c !== DEFAULT_REPO_BADGE_COLOR).map((c) => (
            <button
              key={c}
              type="button"
              className={`cc-swatch${c === project.color ? ' cc-swatch-on' : ''}`}
              style={{ background: c }}
              title={c}
              onClick={() => setColor(c)}
            />
          ))}
        </div>
      ) : null}
      <div className="cc-project-name">
        <i className="cc-project-badge">{project.initials}</i>
        <span ref={projectNameRef}>{project.name}</span>
      </div>
      {project.detail ? <div className="cc-project-detail">{project.detail}</div> : null}
      <div className="cc-pills">
        <span className="cc-pill">
          {project.chats.length === 1
            ? translate('fork.canvas.projectOneChat', '1 chat')
            : translate('fork.canvas.projectChats', '{{count}} chats', {
                count: project.chats.length
              })}
          {agents > 0
            ? ` · ${
                agents === 1
                  ? translate('fork.canvas.projectOneAgent', '1 agente')
                  : translate('fork.canvas.projectAgents', '{{count}} agentes', { count: agents })
              }`
            : null}
        </span>
        {/* How many chats are in each state, with the same icon their pills show. */}
        {(['waiting', 'working', 'unseen', 'monitoring', 'team'] as const).map((s) => {
          const look = chatLook(s, { waking: false, launching: false, launchProblem: false })
          return count(s) ? (
            <span
              key={s}
              className="cc-pill cc-pill-look"
              data-look={look}
              title={`${count(s)} ${chatLookLabel(look)}`}
            >
              <CanvasChatStatusIcon look={look} size={13} />
              {count(s)}
            </span>
          ) : null
        })}
      </div>
    </div>
  )
}

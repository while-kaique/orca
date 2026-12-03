import { useRef, useState } from 'react'
import { ExternalLink, Moon, Palette, Plus, X } from 'lucide-react'
import { DEFAULT_REPO_BADGE_COLOR, REPO_COLORS } from '../../../../shared/repo-badge-color'
import { translate } from '@/i18n/i18n'
import { useAppStore } from '@/store'
import { revealTerminalPane } from '@/lib/reveal-terminal-pane'
import { useTerminalTail } from './canvas-chat-terminal-tail'
import { CanvasChatPeekBody } from './CanvasChatPeekBody'
import { PEEK_W, usePeek } from './use-canvas-chat-peek'
import { CanvasChatTerminal } from './CanvasChatTerminal'
import { CanvasVoiceBar } from './CanvasVoiceBar'
import { useCanvasChatSummary } from './canvas-chats-summary'
import { renderCanvasMarkdown } from './canvas-chats-markdown'
import { useCanvasListenMode } from './canvas-voice-preference'
import { useCanvasChatStatus } from './canvas-chats-data'
import { openPcDeskChatInRepo } from '../sidebar/pc-desk-switcher/launch-pc-desk-chat'
import { closePcDeskChat } from '../sidebar/pc-desk-switcher/close-pc-desk-project'
import { suspendPcDeskChat } from '../sidebar/pc-desk-switcher/suspend-pc-desk-chat'
import {
  CanvasChatCloseDialog,
  CanvasChatStopButtons,
  type CanvasChatCloseStage
} from './CanvasChatCloseDialog'
import type { CanvasBox, CanvasChat, CanvasProject } from './canvas-chats-layout'
import { CanvasChatContextMeter } from './CanvasChatContextMeter'
import { CanvasExecutorCrest } from './CanvasExecutorCrest'
import { useCanvasExecutorName } from './canvas-chat-executor-name'
import { chatShape, chatVisualBox } from './canvas-chat-shape'
import { CanvasChatGate, CanvasChatModel, CanvasChatRole } from './CanvasChatHierarchyBadges'
import { useFitText } from './canvas-chat-fit-text'
import { CanvasProjectClose } from './CanvasProjectClose'
import { CanvasChatLaunchMask } from './CanvasChatLaunchMask'
import { useCanvasLaunchRecord } from './canvas-chat-launch-mask'
import { CARD_GIST_CHARS, replyGist } from './canvas-chat-gist'
import { useCanvasChatWakingStep } from './canvas-chat-waking'
import { CanvasChatWakingLine } from './CanvasChatWakingLine'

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
        {(['waiting', 'working', 'monitoring', 'unseen'] as const).map((s) =>
          count(s) ? (
            <span
              key={s}
              className={`cc-pill cc-pill-${s}`}
              title={`${count(s)} ${STATUS_LABEL[s]}`}
            >
              <i />
              {count(s)}
            </span>
          ) : null
        )}
      </div>
    </div>
  )
}

export function ChatNode({
  chat,
  box,
  open,
  onOpen,
  openSize,
  terminalReady,
  linkRole,
  onWake,
  onLeave,
  onStartLink,
  onDragStart
}: {
  chat: CanvasChat
  box: CanvasBox
  open: boolean
  onOpen: () => void
  openSize: { w: number; h: number }
  terminalReady: boolean
  linkRole: 'source' | 'target' | null
  /** Wakes just this chat when its saved terminal no longer exists (after an Orca restart). */
  onWake: () => void
  /** Leaves the open view; a chat suspended while open would otherwise be woken again by its own open terminal. */
  onLeave: () => void
  onStartLink: (e: React.PointerEvent) => void
  onDragStart: (e: React.PointerEvent) => void
}): React.JSX.Element {
  const cardRef = useRef<HTMLDivElement>(null)
  const status = useCanvasChatStatus(chat)
  const [closeStage, setCloseStage] = useState<CanvasChatCloseStage | null>(null)
  const autoVoice = useCanvasListenMode()
  const launch = useCanvasLaunchRecord(chat.tabId, chat.lines.find((l) => l.role === 'user')?.text)
  const peeking = usePeek(open || chat.hierarchy?.role === 'executor' || launch !== null, cardRef)
  const livePty = useAppStore((s) => s.ptyIdsByTabId[chat.tabId]?.[0] ?? null)
  const tail = useTerminalTail(open ? null : chat.ptyId, status, chat.tabId)
  // The agent's last reply; a chat with a prompt but no reply yet (e.g. after a restart) falls back to its terminal.
  const replyText =
    chat.lines
      .filter((line) => line.role !== 'user')
      .map((line) => line.text)
      .join('\n') || tail.clean.join('\n')
  // Haiku summarizes only when the chat is not mid-turn (done, seen, idle after a restart, background agents),
  // once per reply; a headline from an older reply is never shown.
  const summary = useCanvasChatSummary(
    chat.tabId,
    chat.cwd,
    replyText,
    status !== 'working' && status !== 'waiting',
    chat.startedAt ? String(chat.startedAt) : ''
  )
  const lastPrompt = chat.lines.find((line) => line.role === 'user')
  const executorName = useCanvasExecutorName(chat, lastPrompt?.text ?? '')
  // Only the prose of the reply, cut at a sentence: exit codes, paths and code are noise on a card.
  const preview = replyGist(replyText, CARD_GIST_CHARS)
  const wakingStep = useCanvasChatWakingStep(chat.tabId)
  // When the chat's current state began, for the peek's "há 4 min".
  const since = useAppStore((s) =>
    chat.paneKey ? (s.agentStatusByPaneKey[chat.paneKey]?.stateStartedAt ?? null) : null
  )
  const showInNormalView = (): void => {
    if (
      revealTerminalPane({
        worktreeId: chat.worktreeId,
        tabId: chat.tabId,
        leafId: null,
        executionHostId: null
      })
    ) {
      useAppStore.getState().setActiveView('terminal')
    }
  }
  const peek = peeking.on
  // A planner is a slim card and an executor a hexagon, inside the same slot; open or peeking they are full cards.
  const shape = open || peek ? 'card' : chatShape(chat)
  const visual = shape === 'card' ? box : chatVisualBox(chat, box)
  const headNameRef = useRef<HTMLElement>(null)
  const headName = chat.hierarchy?.role === 'planejador' ? executorName : chat.title
  // Two lines at most inside the card head. Only the slim card and the hexagon must also keep the name inside
  // their height; a full card's feed gives way instead, so its name is never shrunk to the smallest letters.
  useFitText(
    headNameRef,
    headName,
    2,
    `${shape}${open ? 'open' : ''}`,
    open || shape === 'card' ? undefined : cardRef
  )
  const style = open
    ? {
        left: box.x + box.w / 2 - openSize.w / 2,
        top: box.y,
        width: openSize.w,
        height: openSize.h
      }
    : peek
      ? { left: box.x + box.w / 2 - PEEK_W / 2, top: box.y, width: PEEK_W, minHeight: box.h }
      : { left: visual.x, top: visual.y, width: visual.w, height: visual.h }
  const askStop = (): void => {
    peeking.hold()
    setCloseStage('choose')
  }
  const suspend = (): void => {
    setCloseStage(null)
    peeking.release()
    onLeave()
    void suspendPcDeskChat(chat.worktreeId, chat.tabId)
  }
  const closeForGood = (): void => {
    setCloseStage(null)
    closePcDeskChat(chat.worktreeId, chat.tabId)
  }
  return (
    <div
      ref={cardRef}
      className={`cc-node cc-chat${open ? ' cc-open' : ''}${peek ? ' cc-peek' : ''}${shape === 'card' ? '' : ` cc-shape-${shape}`}${linkRole ? ` cc-link-${linkRole}` : ''}`}
      data-chat-key={chat.key}
      data-status={status}
      data-launch={launch ? (launch.problem ? 'problem' : 'on') : undefined}
      data-waking={wakingStep !== null && !open ? '' : undefined}
      data-empty={!lastPrompt && !preview && !summary ? '' : undefined}
      style={style}
      onClick={open ? undefined : onOpen}
      onPointerOver={peeking.over}
      onPointerLeave={peeking.leave}
      onPointerDown={(e) => (open ? e.stopPropagation() : onDragStart(e))}
    >
      {status === 'working' && !open && !peek && shape !== 'crest' && !launch ? (
        <span className="cc-ring" aria-hidden="true">
          <i />
        </span>
      ) : null}
      {open
        ? null
        : (['t', 'r', 'b', 'l'] as const).map((side) => (
            <span
              key={side}
              className={`cc-edge cc-edge-${side}`}
              title={translate('fork.canvas.dragCord', 'Puxe até outro chat para ligar')}
              onPointerDown={onStartLink}
            />
          ))}
      <CanvasChatStopButtons suspended={status === 'suspended'} onAsk={askStop} />
      <CanvasChatCloseDialog
        stage={closeStage}
        name={chat.title}
        working={status === 'working'}
        hasAgents={chat.agents.length > 0}
        canSuspend={status !== 'suspended'}
        onStage={(stage) => {
          setCloseStage(stage)
          if (stage === null) {
            peeking.release()
          }
        }}
        onSuspend={suspend}
        onCloseForGood={closeForGood}
      />
      {launch ? <CanvasChatLaunchMask chat={chat} record={launch} open={open} /> : null}
      {shape === 'crest' ? <CanvasExecutorCrest chat={chat} name={executorName} /> : null}
      <div className="cc-chat-head">
        {shape === 'slim' ? (
          <div className="cc-head-row">
            <CanvasChatRole chat={chat} />
          </div>
        ) : null}
        <div className="cc-head-row">
          <span className="cc-dot" />
          {shape === 'slim' ? null : <CanvasChatRole chat={chat} />}
          <b ref={headNameRef}>{headName}</b>
          {open ? (
            <>
              <button
                className="cc-head-button"
                title={translate('fork.canvas.openNormal', 'Abrir na visão normal')}
                onClick={showInNormalView}
              >
                <ExternalLink size={13} />
              </button>
              <button
                className="cc-head-button cc-head-close"
                title={translate('fork.canvas.closeChat', 'Fechar este chat')}
                onClick={askStop}
              >
                <X size={13} />
              </button>
            </>
          ) : null}
        </div>
        <div className="cc-head-row">
          <CanvasChatContextMeter transcriptPath={chat.transcriptPath} />
          <CanvasChatModel chat={chat} />
          <span className="cc-status">
            {status === 'working' ? <span className="cc-spin" /> : null}
            {status === 'suspended' ? <Moon size={11} className="cc-status-moon" /> : null}
            {STATUS_LABEL[status]}
            {status === 'waiting' && chat.agents.some((agent) => agent.status === 'monitoring') ? (
              <i
                className="cc-status-bg"
                title={translate('fork.canvas.statusAlsoBackground', 'e algo em segundo plano')}
              />
            ) : null}
          </span>
        </div>
      </div>
      {open ? null : <CanvasChatGate chat={chat} />}
      {open ? (
        <>
          <CanvasChatTerminal
            worktreeId={chat.worktreeId}
            tabId={chat.tabId}
            paneKey={chat.paneKey}
            livePty={livePty}
            terminalReady={terminalReady}
            onWake={onWake}
            background={chat.agents
              .filter((agent) => agent.status === 'working' || agent.status === 'monitoring')
              .map((agent) => agent.name)}
          />
          {livePty ? (
            <CanvasVoiceBar ptyId={livePty} cardRef={cardRef} autoStart={autoVoice} />
          ) : null}
        </>
      ) : peek ? (
        <CanvasChatPeekBody
          prompt={lastPrompt?.text}
          reply={replyText}
          summary={summary}
          waitingOnUser={status === 'waiting'}
          since={since}
          asleep={!livePty}
          wakingStep={wakingStep}
        />
      ) : (
        <div className="cc-feed cc-feed-clean">
          {wakingStep !== null ? <CanvasChatWakingLine step={wakingStep} /> : null}
          {lastPrompt ? <div className="cc-prompt">› {lastPrompt.text}</div> : null}
          {summary ? (
            <div className="cc-summary">{renderCanvasMarkdown(summary)}</div>
          ) : preview ? (
            <div className="cc-preview">{renderCanvasMarkdown(preview)}</div>
          ) : (
            <div className="cc-line-empty">
              {translate('fork.canvas.noText', 'sem mensagens ainda')}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

import { translate } from '@/i18n/i18n'
import type { CanvasChatStatus } from './canvas-chats-layout'

/** Fork: what a chat's pill shows, as an icon in a colored circle (04/12, option D: no text on the card). */
export type ChatLook = 'work' | 'done' | 'seen' | 'wait' | 'idle' | 'susp' | 'bg' | 'team' | 'wake'

const BY_STATUS: Record<CanvasChatStatus, ChatLook> = {
  working: 'work',
  unseen: 'done',
  seen: 'seen',
  waiting: 'wait',
  idle: 'idle',
  suspended: 'susp',
  monitoring: 'bg',
  team: 'team'
}

/** Waking or being launched wins over the saved status; a launch that went wrong shows as needing the user. */
export function chatLook(
  status: CanvasChatStatus,
  moment: { waking: boolean; launching: boolean; launchProblem: boolean }
): ChatLook {
  if (moment.launchProblem) {
    return 'wait'
  }
  if (moment.waking || moment.launching) {
    return 'wake'
  }
  return BY_STATUS[status]
}

/** The word for each look, for the tooltip and screen readers only: the pill itself shows no text. */
export function chatLookLabel(look: ChatLook): string {
  switch (look) {
    case 'work':
      return translate('fork.canvas.statusWorking', 'trabalhando')
    case 'done':
      return translate('fork.canvas.lookDone', 'pronto')
    case 'seen':
      return translate('fork.canvas.statusSeen', 'visto')
    case 'wait':
      return translate('fork.canvas.statusWaiting', 'precisa de você')
    case 'idle':
      return translate('fork.canvas.statusIdle', 'parado')
    case 'susp':
      return translate('fork.canvas.statusSuspended', 'suspenso')
    case 'bg':
      return translate('fork.canvas.statusMonitoring', 'em segundo plano')
    case 'team':
      return translate('fork.canvas.statusTeam', 'aguardando equipe')
    case 'wake':
      return translate('fork.canvas.lookWake', 'acordando')
  }
}

// Fork: `/model opus` sent from the chat makes Claude ask "Switch model?" only in the terminal. The person already
// chose the model by typing the command, so the chat answers "yes" for them when that dialog shows up soon after.

const CONFIRM_WINDOW_MS = 20_000
const armedUntilByPtyId = new Map<string, number>()

/** `/model <name>` with an argument; bare `/model` opens the chat's own model picker instead. */
export function isNativeChatModelSwitchCommand(text: string): boolean {
  return /^\/model\s+\S/i.test(text.trim())
}

export function armNativeChatModelSwitchConfirm(ptyId: string, now = Date.now()): void {
  armedUntilByPtyId.set(ptyId, now + CONFIRM_WINDOW_MS)
}

export function isNativeChatModelSwitchConfirmArmed(ptyId: string, now = Date.now()): boolean {
  const until = armedUntilByPtyId.get(ptyId)
  if (until === undefined) {
    return false
  }
  if (until <= now) {
    armedUntilByPtyId.delete(ptyId)
    return false
  }
  return true
}

export function disarmNativeChatModelSwitchConfirm(ptyId: string): void {
  armedUntilByPtyId.delete(ptyId)
}

/** The option that accepts the switch ("Yes", "Sim", "Yes, switch..."), or -1 when none reads as a yes. */
export function findModelSwitchYesOption(labels: readonly string[]): number {
  return labels.findIndex((label) => /^(yes|sim)\b/i.test(label.trim()))
}

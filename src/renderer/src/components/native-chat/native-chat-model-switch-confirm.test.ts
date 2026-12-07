import { describe, expect, it } from 'vitest'
import {
  armNativeChatModelSwitchConfirm,
  disarmNativeChatModelSwitchConfirm,
  findModelSwitchYesOption,
  isNativeChatModelSwitchCommand,
  isNativeChatModelSwitchConfirmArmed
} from './native-chat-model-switch-confirm'

describe('native chat model switch confirm', () => {
  it('arms only for /model with a name', () => {
    expect(isNativeChatModelSwitchCommand('/model opus')).toBe(true)
    expect(isNativeChatModelSwitchCommand('  /model sonnet ')).toBe(true)
    expect(isNativeChatModelSwitchCommand('/model')).toBe(false)
    expect(isNativeChatModelSwitchCommand('troca pro /model opus')).toBe(false)
  })

  it('expires after the window and can be disarmed', () => {
    armNativeChatModelSwitchConfirm('pty-1', 1_000)
    expect(isNativeChatModelSwitchConfirmArmed('pty-1', 5_000)).toBe(true)
    expect(isNativeChatModelSwitchConfirmArmed('pty-1', 30_000)).toBe(false)
    armNativeChatModelSwitchConfirm('pty-2', 1_000)
    disarmNativeChatModelSwitchConfirm('pty-2')
    expect(isNativeChatModelSwitchConfirmArmed('pty-2', 1_500)).toBe(false)
  })

  it('finds the yes option and never guesses', () => {
    expect(findModelSwitchYesOption(['Yes, switch to Opus', 'No'])).toBe(0)
    expect(findModelSwitchYesOption(['Não', 'Sim'])).toBe(1)
    expect(findModelSwitchYesOption(['Keep current model', 'Cancel'])).toBe(-1)
  })
})

import { describe, expect, it } from 'vitest'
import { parseClaudeTerminalDialog, readClaudeTerminalPrompt } from './native-chat-terminal-dialog'

// Screen captured from Claude Code 2.1.331 after `/model sonnet` mid-turn.
const SWITCH_MODEL_SCREEN = [
  '* Brewed for 37s · done 9:40 AM',
  'Background update waiting while this panel is open',
  '────────────────────────────────────────────────────────────',
  '',
  '  Switch model?',
  '  Your next response will be slower and use more tokens',
  '',
  '  This conversation is cached for the current model. Switching to Sonnet 5.5 means the full history gets re-read.',
  '',
  '  ❯ 1. Yes, switch to Sonnet 5.5',
  '    2. No, go back',
  '',
  '  Enter to confirm · Esc to cancel'
]

// Claude Code 2.1.356, as Orca's screen read returns it: no blank lines, key hints in lowercase.
const EFFORT_SCREEN = [
  '❯ /effort low',
  '  ⎿  Set effort level to low (saved as your default for new sessions)',
  ' Set effort level to low (saved as your default for new sessions): Quick, straightforward… ▔',
  '  Effort',
  '                             Faster                             Smarter',
  '                             ─▲────      Ultracode  off',
  '                             low     medium     high     xhigh      max      tab to toggle',
  '  ←/→ to adjust · s to use this session only · enter to save · esc to cancel'
]

const INPUT_BOX = ['─'.repeat(60), '❯ ', '─'.repeat(60), '  ⏵⏵ auto mode on (shift+tab to cycle)']

describe('parseClaudeTerminalDialog', () => {
  it('reads the model-switch dialog with a key sequence per option', () => {
    expect(parseClaudeTerminalDialog(SWITCH_MODEL_SCREEN)).toEqual({
      title: 'Switch model?',
      description:
        'Your next response will be slower and use more tokens\nThis conversation is cached for the current model. Switching to Sonnet 5.5 means the full history gets re-read.',
      options: [
        { label: 'Yes, switch to Sonnet 5.5', send: '\r' },
        { label: 'No, go back', send: '\u001b[B\r' }
      ]
    })
  })

  it('reads the lowercase key hints of newer Claude versions', () => {
    const lowercased = SWITCH_MODEL_SCREEN.map((line) =>
      line.startsWith('────') ? '▔'.repeat(60) : line.replace('Enter to', 'enter to')
    ).map((line) => line.replace('Esc to', 'esc to'))
    expect(parseClaudeTerminalDialog(lowercased)).toMatchObject({
      title: 'Switch model?',
      options: [{ label: 'Yes, switch to Sonnet 5.5' }, { label: 'No, go back' }]
    })
  })

  it('ignores dialog text quoted in the chat while the input box is open', () => {
    expect(readClaudeTerminalPrompt([...SWITCH_MODEL_SCREEN, ...INPUT_BOX])).toBeNull()
    expect(readClaudeTerminalPrompt([...EFFORT_SCREEN, ...INPUT_BOX])).toBeNull()
  })

  it('ignores a screen with no dialog', () => {
    expect(parseClaudeTerminalDialog(['> hello', '  1. not a dialog'])).toBeNull()
  })
})

describe('readClaudeTerminalPrompt', () => {
  it('turns a panel with no numbered options into its text plus the keys that drive it', () => {
    expect(readClaudeTerminalPrompt(EFFORT_SCREEN)).toEqual({
      title: 'Effort',
      options: [],
      terminalPanel: {
        lines: [
          'Faster                             Smarter',
          '─▲────      Ultracode  off',
          'low     medium     high     xhigh      max      tab to toggle'
        ],
        hints: [
          {
            keys: [
              { cap: '←', send: '\u001b[D' },
              { cap: '→', send: '\u001b[C' }
            ],
            action: 'adjust'
          },
          { keys: [{ cap: 's', send: 's' }], action: 'use this session only' },
          { keys: [{ cap: 'enter', send: '\r' }], action: 'save' },
          { keys: [{ cap: 'esc', send: '\u001b' }], action: 'cancel' }
        ]
      }
    })
  })
})

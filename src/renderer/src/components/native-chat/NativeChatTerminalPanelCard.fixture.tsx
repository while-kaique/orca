import { defineFixture } from '../../component-fixtures/component-fixture'
import { parseClaudeTerminalPanel } from '../../../../shared/native-chat/input/native-chat-terminal-panel'
import { nativeChatAppearanceStyle } from './native-chat-appearance-style'
import { NativeChatTerminalPanelCard } from './NativeChatTerminalPanelCard'

// Screens captured from Claude Code 2.1.356.
const EFFORT = [
  '▔▔▔▔▔▔▔▔',
  '  Effort',
  '',
  '                             Faster                             Smarter',
  '                             ─▲────────────────────────────────────────      Ultracode  off',
  '                             low     medium     high     xhigh      max      tab to toggle',
  '',
  '',
  '  ←/→ to adjust · s to use this session only · enter to save · esc to cancel'
]

const MODEL = [
  '▔▔▔▔▔▔▔▔',
  '  Select model',
  '  Your pick is the default for new sessions. For other models, use --model.',
  '',
  '  ❯ 1. Default (recommended) ✔  Use the default model (currently Opus 5.6) · $4/$20 per Mtok',
  '    2. Opus                     Opus 5.6 · For complex work and everyday tasks · $4/$20 per Mtok',
  '    3. Fable                    Fable 5.2 · For your toughest challenges · $8/$40 per Mtok',
  '    4. Sonnet                   Sonnet 5.6 · Most efficient for simpler tasks · $2/$10 per Mtok',
  '    5. Haiku                    Haiku 5.5 · Fastest for quick answers · $0.10/$0.50 per Mtok ($0.50/$2.50 for prompts',
  '                                over 100k)',
  '',
  '  ○ Low effort ←/→ to adjust',
  '',
  '  ↑/↓ to navigate · s to use this session only · enter to save · esc to cancel'
]

function Panel({ screen }: { screen: string[] }): React.JSX.Element | null {
  const open = parseClaudeTerminalPanel(screen)
  return open ? (
    <div
      className="native-chat-appearance bg-chat-canvas p-4"
      style={nativeChatAppearanceStyle({})}
    >
      <NativeChatTerminalPanelCard title={open.title} panel={open.panel} onKey={() => {}} />
    </div>
  ) : null
}

export const effort = defineFixture({ width: 760, render: () => <Panel screen={EFFORT} /> })

export const model = defineFixture({ width: 760, render: () => <Panel screen={MODEL} /> })

export const modelNarrow = defineFixture({ width: 420, render: () => <Panel screen={MODEL} /> })

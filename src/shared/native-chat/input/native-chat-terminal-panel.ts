const PANEL_BAND = /▔$/u
const INPUT_BOX_BORDER = /^\s*─{8,}/u
const FOOTER_KEY = /\b(?:enter|esc)\b/i
const MAX_FOOTER_LINES = 3
const ESC = String.fromCharCode(27)

const KEY_BYTES: Readonly<Record<string, string>> = {
  enter: '\r',
  esc: ESC,
  tab: '\t',
  'shift+tab': `${ESC}[Z`,
  space: ' ',
  backspace: String.fromCharCode(127),
  '↑': `${ESC}[A`,
  '↓': `${ESC}[B`,
  '→': `${ESC}[C`,
  '←': `${ESC}[D`
}

const DOM_KEY_NAMES: Readonly<Record<string, string>> = {
  Enter: 'enter',
  Escape: 'esc',
  Tab: 'tab',
  Backspace: 'backspace',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowRight: '→',
  ArrowLeft: '←'
}

export type ChatTerminalPanelKey = { cap: string; send: string }

/** One footer hint, e.g. `↑/↓ to navigate`: every key it names plus what they do. */
export type ChatTerminalPanelHint = { keys: ChatTerminalPanelKey[]; action: string }

export type ChatTerminalPanel = { lines: string[]; hints: ChatTerminalPanelHint[] }

/** An open dialog or panel replaces Claude's input box, so a box (two borders) further down means the match is only
 *  chat text. The prompt line between them can't be the test: the screen reader blanks a typed draft. */
export function hasClaudeInputBoxBelow(lines: readonly string[], from: number): boolean {
  return lines.filter((line, index) => index > from && INPUT_BOX_BORDER.test(line)).length >= 2
}

function terminalPanelKeyBytes(cap: string): string | null {
  const name = cap.toLowerCase()
  const control = /^ctrl\+([a-z])$/.exec(name)?.[1]
  if (control) {
    return String.fromCharCode(control.charCodeAt(0) & 31)
  }
  return KEY_BYTES[name] ?? ([...cap].length === 1 ? cap : null)
}

/** The bytes for a key pressed on the panel card; null leaves the key to the app. */
export function chatTerminalPanelKeyFromEvent(
  event: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean },
  panel: ChatTerminalPanel
): string | null {
  if (event.metaKey || event.altKey) {
    return null
  }
  if (event.ctrlKey) {
    // Only chords the panel itself advertises; every other one stays an app shortcut.
    const cap = `ctrl+${event.key.toLowerCase()}`
    const keys = panel.hints.flatMap((hint) => hint.keys)
    return keys.find((key) => key.cap.toLowerCase() === cap)?.send ?? null
  }
  if (event.key === 'Tab' && event.shiftKey) {
    return KEY_BYTES['shift+tab']!
  }
  const named = DOM_KEY_NAMES[event.key]
  return named ? KEY_BYTES[named]! : [...event.key].length === 1 ? event.key : null
}

function parseHints(footer: string): ChatTerminalPanelHint[] {
  return footer.split(/\s+·\s+/).flatMap((part) => {
    const [, token, action] = /^(\S+) to (.+)$/i.exec(part.trim()) ?? []
    if (!token || !action) {
      return []
    }
    const caps = token === '/' ? [token] : token.split('/')
    const keys = caps.flatMap((cap) => {
      const send = terminalPanelKeyBytes(cap)
      return send === null ? [] : [{ cap, send }]
    })
    return keys.length > 0 ? [{ keys, action }] : []
  })
}

function isHintRow(line: string): boolean {
  return line.includes(' ·') && parseHints(line).length > 0
}

function trimBlankRuns(lines: readonly string[]): string[] {
  const kept = lines.filter((line, index) => line !== '' || (lines[index - 1] ?? '') !== '')
  return kept.at(-1) === '' ? kept.slice(0, -1) : kept
}

/** Fork: every Claude panel (`/effort`, `/config`, `/resume`...) opens under a `▔` band and ends in a key-hint footer;
 *  read any of them off the screen, so a command Claude adds later needs no mapping here. */
export function parseClaudeTerminalPanel(
  screen: readonly string[]
): { title: string; panel: ChatTerminalPanel } | null {
  const lines = screen.map((line) => line.trimEnd())
  const band = lines.findLastIndex((line) => PANEL_BAND.test(line))
  if (band === -1 || hasClaudeInputBoxBelow(lines, band)) {
    return null
  }
  const below = lines.slice(band + 1)
  const end = below.findLastIndex((line) => line !== '') + 1
  let footerStart = end - 1
  // A narrow terminal wraps the footer; blank lines can't delimit it, since the screen reader drops them.
  while (
    footerStart > 0 &&
    end - footerStart < MAX_FOOTER_LINES &&
    (!FOOTER_KEY.test(below.slice(footerStart, end).join(' ')) ||
      isHintRow(below[footerStart - 1]!))
  ) {
    footerStart -= 1
  }
  const footer = below
    .slice(footerStart, end)
    .map((line) => line.trim())
    .join(' ')
  const content = below.slice(0, Math.max(0, footerStart))
  const titleIndex = content.findIndex((line) => line !== '')
  if (titleIndex === -1 || !FOOTER_KEY.test(footer)) {
    return null
  }
  const heading = content[titleIndex]!.trim()
  const [title = heading, ...tabs] = heading.split(/\s{2,}/)
  const body = content.slice(tabs.length > 0 ? titleIndex : titleIndex + 1)
  const indents = body.filter((line) => line !== '').map((line) => line.search(/\S/))
  const indent = indents.length > 0 ? Math.min(...indents) : 0
  return {
    title,
    panel: {
      lines: trimBlankRuns(body.map((line) => line.slice(indent))),
      hints: parseHints(footer)
    }
  }
}

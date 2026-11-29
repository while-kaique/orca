import { open } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { ipcMain } from 'electron'
import {
  contextTokensFromTranscriptTail,
  type CanvasContextTokens
} from '../../../shared/canvas-context-tokens'
import {
  modelFromTranscriptTail,
  type CanvasChatModels
} from '../../../shared/canvas-chat-transcript-model'
import { isTrustedBrowserRenderer } from '../browser/browser-renderer-trust'
import { claudeProfileHistoryDirs } from '../../claude-accounts/claude-profile-installed-router'
import { claudeProjectsHostDirs } from '../../ai-vault/session-scanner-roots'

// Fork: the flowchart's context meter reads each chat's Claude transcript instead of a status line.

const TAIL_BYTES = 400_000
const MAX_TRANSCRIPTS = 200

/** Claude's projects folders: ~/.claude, CLAUDE_CONFIG_DIR, and each Orca profile home (named by folder, since Orca's own env may lack CLAUDE_CONFIG_DIR). */
function isClaudeTranscript(path: string): boolean {
  if (!path.endsWith('.jsonl')) {
    return false
  }
  const target = resolve(path).toLowerCase()
  const inKnownRoot = [...claudeProjectsHostDirs(), ...claudeProfileHistoryDirs('projects')].some(
    (dir) => target.startsWith(`${resolve(dir)}${sep}`.toLowerCase())
  )
  const named = ['.claude', 'claude-profiles'].some((home) =>
    target.includes(`${sep}${home}${sep}`)
  )
  return inKnownRoot || (named && target.includes(`${sep}projects${sep}`))
}

async function readTail(path: string): Promise<string | null> {
  try {
    const file = await open(path, 'r')
    try {
      const { size } = await file.stat()
      const span = Math.min(size, TAIL_BYTES)
      const buffer = Buffer.alloc(span)
      await file.read(buffer, 0, span, size - span)
      return buffer.toString('utf8')
    } finally {
      await file.close()
    }
  } catch {
    // A chat that has not written its transcript yet, or one that was deleted.
    return null
  }
}

export async function readCanvasContextTokens(
  paths: readonly string[]
): Promise<CanvasContextTokens> {
  const tokens: CanvasContextTokens = {}
  const wanted = [...new Set(paths)].filter(isClaudeTranscript).slice(0, MAX_TRANSCRIPTS)
  await Promise.all(
    wanted.map(async (path) => {
      const tail = await readTail(path)
      const count = tail === null ? null : contextTokensFromTranscriptTail(tail)
      if (count !== null) {
        tokens[path] = count
      }
    })
  )
  return tokens
}

export async function readCanvasChatModels(paths: readonly string[]): Promise<CanvasChatModels> {
  const models: CanvasChatModels = {}
  const wanted = [...new Set(paths)].filter(isClaudeTranscript).slice(0, MAX_TRANSCRIPTS)
  await Promise.all(
    wanted.map(async (path) => {
      const tail = await readTail(path)
      const model = tail === null ? null : modelFromTranscriptTail(tail)
      if (model !== null) {
        models[path] = model
      }
    })
  )
  return models
}

export function registerCanvasContextTokensHandler(): void {
  ipcMain.removeHandler('repos:readCanvasContextTokens')
  ipcMain.handle('repos:readCanvasContextTokens', (event, paths: unknown) =>
    isTrustedBrowserRenderer(event.sender) &&
    Array.isArray(paths) &&
    paths.every((path) => typeof path === 'string')
      ? readCanvasContextTokens(paths)
      : Promise.resolve({})
  )
  ipcMain.removeHandler('repos:readCanvasChatModels')
  ipcMain.handle('repos:readCanvasChatModels', (event, paths: unknown) =>
    isTrustedBrowserRenderer(event.sender) &&
    Array.isArray(paths) &&
    paths.every((path) => typeof path === 'string')
      ? readCanvasChatModels(paths)
      : Promise.resolve({})
  )
}

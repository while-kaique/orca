import { describe, expect, it } from 'vitest'
import { listRailPath } from './canvas-chat-line-paths'
import { chatLook } from './canvas-chat-status-look'

const calm = { waking: false, launching: false, launchProblem: false }

describe('chatLook', () => {
  it('gives every status its own icon', () => {
    expect(chatLook('working', calm)).toBe('work')
    expect(chatLook('unseen', calm)).toBe('done')
    expect(chatLook('seen', calm)).toBe('seen')
    expect(chatLook('waiting', calm)).toBe('wait')
    expect(chatLook('idle', calm)).toBe('idle')
    expect(chatLook('suspended', calm)).toBe('susp')
    expect(chatLook('monitoring', calm)).toBe('bg')
    expect(chatLook('team', calm)).toBe('team')
  })

  it('shows waking or launching over the saved status, and a failed launch as needing the user', () => {
    expect(chatLook('suspended', { ...calm, waking: true })).toBe('wake')
    expect(chatLook('idle', { ...calm, launching: true })).toBe('wake')
    expect(chatLook('idle', { ...calm, launching: true, launchProblem: true })).toBe('wait')
  })
})

describe('listRailPath', () => {
  const project = { x: 0, y: 0, w: 410, h: 116 }

  it('runs down the rail and into the left side of a pill under the project', () => {
    const pill = { x: 56, y: 144, w: 340, h: 64 }
    expect(listRailPath(project, pill, 28)).toBe('M28 116 V166 Q28 176 38 176 H56')
  })

  it('runs up the rail to a pill above the project', () => {
    const pill = { x: 56, y: -100, w: 340, h: 64 }
    expect(listRailPath(project, pill, 28)).toBe('M28 0 V-58 Q28 -68 38 -68 H56')
  })

  it('falls back to the usual line for a pill dragged to the left of the rail', () => {
    const pill = { x: -400, y: 144, w: 340, h: 64 }
    expect(listRailPath(project, pill, 28).startsWith('M28 116')).toBe(false)
  })
})

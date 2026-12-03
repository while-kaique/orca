import { describe, expect, it } from 'vitest'
import { isProseLine, replyGist, replyQuestion, sinceLabel } from './canvas-chat-gist'

describe('isProseLine', () => {
  it('drops terminal noise', () => {
    expect(isProseLine('Exit code 1 12211')).toBe(false)
    expect(isProseLine('C:\\Users\\User\\AppData\\Local\\Temp\\app')).toBe(false)
    expect(
      isProseLine("36 - 37 - 38 -ad = carrega('ad', 'tools/sinapse/achar-dois-produtos.py')")
    ).toBe(false)
    expect(isProseLine('⎿  Read 120 lines')).toBe(false)
    expect(isProseLine('PS C:\\Users\\User> npm test')).toBe(false)
  })

  it('keeps sentences, even with a path inside', () => {
    expect(isProseLine('Se quiser saber o porquê do "Téo", vale perguntar direto a ele.')).toBe(
      true
    )
    expect(isProseLine('Editei o arquivo src/renderer/app.ts e rodei os testes.')).toBe(true)
    expect(isProseLine('- Conferir os **totais** do trimestre')).toBe(true)
  })
})

describe('replyGist', () => {
  it('returns null when the reply is only output', () => {
    expect(
      replyGist('Exit code 1 12211\nC:\\Users\\User\\AppData\\Local\\Temp\\app', 140)
    ).toBeNull()
  })

  it('skips code blocks and keeps the prose', () => {
    const reply =
      'Pronto, o teste passou.\n```ts\nconst a = carrega("ad", "x/y/z.py")\n```\nFalta o seu OK.'
    expect(replyGist(reply, 140)).toBe('Pronto, o teste passou. Falta o seu OK.')
  })

  it('cuts at a sentence end when it can', () => {
    const reply =
      'O relatório foi refeito com as tabelas novas. A aba resumo agora soma os três centros de custo e confere com o total.'
    expect(replyGist(reply, 60)).toBe('O relatório foi refeito com as tabelas novas.')
  })

  it('never leaves a bold mark open', () => {
    const gist = replyGist(
      'Tudo certo com a **versão nova do relatório de custos do trimestre**',
      40
    )
    expect(gist?.includes('**')).toBe(false)
  })
})

describe('replyQuestion', () => {
  it('takes the last prose line', () => {
    expect(replyQuestion('Fiz as mudanças.\n\nPosso subir para o git agora?')).toBe(
      'Posso subir para o git agora?'
    )
  })
})

describe('sinceLabel', () => {
  it('reads like a person', () => {
    const now = 10 * 24 * 3_600_000
    expect(sinceLabel(now - 20_000, now)).toBe('agora')
    expect(sinceLabel(now - 4 * 60_000, now)).toBe('há 4 min')
    expect(sinceLabel(now - 3 * 3_600_000, now)).toBe('há 3 h')
    expect(sinceLabel(now - 26 * 3_600_000, now)).toBe('há 1 dia')
  })
})

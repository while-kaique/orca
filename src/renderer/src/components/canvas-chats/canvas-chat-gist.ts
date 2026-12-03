/**
 * Fork: the short, readable gist of Claude's reply for a closed card and its hover peek. Terminal output
 * (exit codes, paths, code, tool markers) is dropped; what is left is the prose, cut at a sentence.
 */

const TOOL_MARK = /^[⎿✻✶✳✢·●•>$#|┃│─═╭╰]/u
const SHELL_PROMPT = /^(PS )?[A-Za-z]:\\|^[~/][\w./-]*\$/u
const EXIT_CODE = /^exit code\b/iu
const PATH = /(?:[A-Za-z]:\\|\.{0,2}\/)?(?:[\w.-]+[\\/]){2,}[\w.-]*/gu
const CODE_SPAN = /`[^`]*`/gu
const URL = /https?:\/\/\S+/gu
const WORD = /^[\p{L}][\p{L}'’-]*[.,:;!?)]*$/u

/** A line of text a person would read: enough real words, not mostly code, numbers or paths. */
export function isProseLine(line: string): boolean {
  const text = line.trim().replace(/^(?:[-*]|\d+[.)])\s+/u, '')
  if (!text || TOOL_MARK.test(text) || SHELL_PROMPT.test(text) || EXIT_CODE.test(text)) {
    return false
  }
  const words = text.replace(URL, ' ').replace(PATH, ' ').replace(CODE_SPAN, 'x').split(/\s+/u)
  const real = words.filter((word) => word.length >= 2 && WORD.test(word.replace(/^[(*_"“]+/u, '')))
  return real.length >= 3 && real.length / text.split(/\s+/u).length >= 0.5
}

/** Cuts at the last sentence end that leaves at least a third of the room used, else at a word. */
function cutClean(text: string, max: number): string {
  if (text.length <= max) {
    return text
  }
  const head = text.slice(0, max)
  const sentence = Math.max(head.lastIndexOf('. '), head.lastIndexOf('! '), head.lastIndexOf('? '))
  if (sentence > max / 3) {
    return head.slice(0, sentence + 1)
  }
  const space = head.lastIndexOf(' ')
  return `${(space > max / 2 ? head.slice(0, space) : head).replace(/[\s,;:—-]+$/u, '')}…`
}

/** A cut can leave `**` or a backtick open, which would print as raw marks: drop from the last opener. */
function closeMarks(text: string): string {
  let out = text
  for (const mark of ['**', '`']) {
    if ((out.split(mark).length - 1) % 2 === 1) {
      out = out.slice(0, out.lastIndexOf(mark)).trimEnd()
    }
  }
  return out
}

/** The reply's prose as one paragraph, cut cleanly at `max` characters; null when it has no prose at all. */
export function replyGist(reply: string | undefined, max: number): string | null {
  let fenced = false
  const prose = (reply ?? '')
    .replace(/\r/gu, '')
    .split('\n')
    .filter((line) => {
      if (/^\s*```/u.test(line)) {
        fenced = !fenced
        return false
      }
      return !fenced && isProseLine(line)
    })
    .map((line) =>
      line
        .trim()
        .replace(/^#+\s*/u, '')
        .replace(/^[●•]\s*/u, '')
    )
    .join(' ')
    .replace(/\s+/gu, ' ')
    .trim()
  return prose ? closeMarks(cutClean(prose, max)) : null
}

/** The closed card says in one or two lines where the chat is. */
export const CARD_GIST_CHARS = 140
/** The hover peek: a little more, still short enough to read at a glance. */
export const PEEK_GIST_CHARS = 280

/** The last prose line of the reply, which is where Claude asks the user something. */
export function replyQuestion(reply: string | undefined): string | null {
  const lines = (reply ?? '').replace(/\r/gu, '').split('\n').filter(isProseLine)
  const last = lines.at(-1)?.trim()
  return last ? closeMarks(cutClean(last.replace(/^[-*]\s+/u, ''), 200)) : null
}

/** "agora", "há 4 min", "há 2 h", "há 3 dias". */
export function sinceLabel(at: number, now: number): string {
  const minutes = Math.floor((now - at) / 60_000)
  if (minutes < 1) {
    return 'agora'
  }
  if (minutes < 60) {
    return `há ${minutes} min`
  }
  const hours = Math.floor(minutes / 60)
  if (hours < 24) {
    return `há ${hours} h`
  }
  const days = Math.floor(hours / 24)
  return days === 1 ? 'há 1 dia' : `há ${days} dias`
}

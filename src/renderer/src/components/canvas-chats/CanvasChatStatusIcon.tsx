import type { ChatLook } from './canvas-chat-status-look'

/** The icon of each look, drawn with the pill's color (currentColor). Same drawings as the approved mock-up. */
function Glyph({ look }: { look: ChatLook }): React.JSX.Element {
  switch (look) {
    case 'work':
      return <path d="M21 12a9 9 0 1 1-6.2-8.56" />
    case 'done':
      return <path d="M20 6 9 17l-5-5" />
    case 'seen':
      return (
        <>
          <path d="M18 6 7 17l-5-5" />
          <path d="m22 10-7.5 7.5L13 16" />
        </>
      )
    case 'wait':
      return (
        <>
          <path d="M12 6v8" />
          <path d="M12 18.5h.01" />
        </>
      )
    case 'idle':
      return (
        <>
          <rect x="6" y="5" width="4" height="14" rx="1" />
          <rect x="14" y="5" width="4" height="14" rx="1" />
        </>
      )
    case 'susp':
      return <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    case 'bg':
      return <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    case 'team':
      return (
        <>
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </>
      )
    case 'wake':
      return (
        <>
          <path d="M12 2v6" />
          <path d="m4.9 10.9 1.4 1.4" />
          <path d="M2 18h2" />
          <path d="M20 18h2" />
          <path d="m19.1 10.9-1.4 1.4" />
          <path d="M22 22H2" />
          <path d="M16 18a4 4 0 0 0-8 0" />
        </>
      )
  }
}

export function CanvasChatStatusIcon({
  look,
  size
}: {
  look: ChatLook
  size: number
}): React.JSX.Element {
  return (
    <svg
      aria-hidden="true"
      className={look === 'work' ? 'cc-look-spin' : undefined}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={look === 'wait' ? 3 : 2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Glyph look={look} />
    </svg>
  )
}

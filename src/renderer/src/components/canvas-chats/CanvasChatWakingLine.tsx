import { translate } from '@/i18n/i18n'
import type { LaunchStep } from './canvas-chat-launch-mask'

function stepLabel(step: LaunchStep): string {
  switch (step) {
    case 1:
      return translate('fork.canvas.wake.step1', 'Abrindo o terminal')
    case 2:
      return translate('fork.canvas.wake.step2', 'Retomando a conversa')
    case 3:
      return translate('fork.canvas.wake.step3', 'Claude pronto')
  }
}

/** A closed card's waking, in one line: spinner, "Acordando o chat", the step and its name, and three dots. */
export function CanvasChatWakingLine({ step }: { step: LaunchStep }): React.JSX.Element {
  return (
    <div className="cc-waking" role="status">
      <span className="cc-spin" />
      <div className="cc-waking-text">
        <b>{translate('fork.canvas.wake.title', 'Acordando o chat')}</b>
        <span>
          {step}/3 · {stepLabel(step)}
        </span>
      </div>
      <span className="cc-waking-dots" aria-hidden="true">
        {([1, 2, 3] as const).map((n) => (
          <i key={n} data-done={n < step ? '' : undefined} data-now={n === step ? '' : undefined} />
        ))}
      </span>
    </div>
  )
}

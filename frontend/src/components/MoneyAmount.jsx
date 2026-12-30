import { formatDisplayAmount } from '../utils/currency'
import { useDisplay } from '../context/DisplayContext'
import { cn } from '@/lib/utils'

/**
 * Renders a monetary figure in the active display currency (RUB or USD)
 * with muted cents and automatic privacy masking.
 */
export default function MoneyAmount({
  rub,
  signed = false,
  withSymbol = true,
  className,
  fractionClassName,
  currencyOverride,
  rateOverride,
  hiddenOverride,
}) {
  const display = useDisplay()
  const currency = currencyOverride ?? display.currency
  const rate = rateOverride !== undefined ? rateOverride : display.rate
  const hidden = hiddenOverride !== undefined ? hiddenOverride : display.hidden

  const parts = formatDisplayAmount(rub, { currency, rate, hidden, signed, withSymbol })

  return (
    <span className={cn('tabular-nums', className)} aria-label={parts.masked ? 'Сумма скрыта' : undefined}>
      {parts.main}
      {parts.fraction && (
        <span className={cn('text-[var(--qg-quiet)]', fractionClassName)}>{parts.fraction}</span>
      )}
      {parts.symbol}
      {parts.srUnit && <span className="sr-only">{parts.srUnit}</span>}
    </span>
  )
}

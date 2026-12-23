import { usePreference } from '../lib/preferences'
import { useLayoutEffect, useRef } from 'react'
import { useDisplay } from '../context/DisplayContext'
import { usePrefersReducedMotion } from '../hooks/useReducedMotion'
import { formatDisplayAmount } from '../utils/currency'
import MoneyAmount from './MoneyAmount'

export default function AnimatedTotal({ rub, revision, withSymbol = true, fractionClassName }) {
  const { currency, rate, hidden } = useDisplay()
  const animate = usePreference('animate')
  const reduced = usePrefersReducedMotion() || !animate
  const overlay = useRef(null)
  const usdRate = currency === 'USD' ? rate : null

  useLayoutEffect(() => {
    if (hidden || reduced || !rub) return
    const node = overlay.current
    const start = performance.now()
    let frame
    const tick = now => {
      const t = Math.max(0, (now - start) / 550)
      if (t >= 1) {
        node.removeAttribute('data-count')
        return
      }
      const amount = Math.round(rub * (1 - (1 - t) ** 3))
      const { main, fraction, symbol } = formatDisplayAmount(amount, { currency, rate: usdRate, withSymbol })
      node.dataset.count = main + fraction + symbol
      frame = requestAnimationFrame(tick)
    }
    tick(start)
    return () => {
      cancelAnimationFrame(frame)
      node.removeAttribute('data-count')
    }
  }, [rub, revision, currency, usdRate, withSymbol, hidden, reduced])

  // The final amount always defines layout and is the only value read by VoiceOver.
  return (
    <span className="qg-total relative inline-block tabular-nums">
      <span ref={overlay} aria-hidden="true" className="absolute inset-0 pointer-events-none" />
      <MoneyAmount rub={rub} withSymbol={withSymbol} fractionClassName={fractionClassName} />
    </span>
  )
}

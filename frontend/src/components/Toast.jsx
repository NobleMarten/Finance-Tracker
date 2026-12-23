import { useEffect, useRef } from 'react'
import { Check, CircleAlert } from 'lucide-react'
import { haptic } from '../lib/haptics'

/**
 * QuietGlass pill toast. `message` is a string or
 * `{ text, tone?: 'error', duration?: number, actionLabel?: string, onAction?: () => void }`.
 * Mobile: centred above the floating BottomNav dock. Desktop: bottom-right corner.
 */
export default function Toast({ message, onClose, desktop = false }) {
  const isObj = typeof message === 'object' && message !== null
  const text = isObj ? message.text : message
  const error = isObj && message.tone === 'error'
  const actionLabel = isObj ? message.actionLabel : null
  const onAction = isObj ? message.onAction : null
  const duration = (isObj && message.duration) || (onAction ? 5000 : 2600)
  const actedRef = useRef(false)

  useEffect(() => {
    actedRef.current = false
    const timer = setTimeout(onClose, duration)
    return () => clearTimeout(timer)
  }, [message, duration, onClose])

  const triggerAction = () => {
    if (actedRef.current || !onAction) return
    actedRef.current = true
    haptic()
    onAction()
  }

  return (
    <div
      className={
        desktop
          ? 'fixed bottom-7 right-7 z-[60] animate-toast-in-right'
          : 'fixed left-1/2 z-[60] -translate-x-1/2 animate-toast-in'
      }
      style={desktop ? undefined : { bottom: 'calc(env(safe-area-inset-bottom) + 86px)' }}
    >
      <div
        className={`qg-popover flex items-center gap-2.5 rounded-full py-2.5 pl-2.5 text-[var(--qg-primary)] ${
          actionLabel ? 'pr-2.5' : 'pr-5'
        }`}
        style={{ maxWidth: desktop ? 420 : 'min(352px, calc(100vw - 32px))' }}
      >
        <span
          className={`flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full ${
            error ? 'bg-[#e5485d] text-white' : 'bg-white/[0.14] text-[var(--qg-accent)]'
          }`}
        >
          {error ? <CircleAlert className="h-3.5 w-3.5" strokeWidth={2.6} /> : <Check className="h-3.5 w-3.5" strokeWidth={3} />}
        </span>
        <span role="status" aria-live="polite" className="truncate text-[13px] font-semibold leading-snug">
          {text}
        </span>
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={triggerAction}
            className="ml-1 flex-shrink-0 rounded-full bg-white/[0.11] px-3 py-1 text-[13px] font-bold text-[var(--qg-accent)] transition-colors hover:bg-white/[0.18] active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  )
}

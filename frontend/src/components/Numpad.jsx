import { Delete } from 'lucide-react'

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '←']

/**
 * QuietGlass custom numeric keypad (matches `ui.digit` & `addExpense.keyboard`).
 * 3×4 grid of 53px rounded-[16px] dark-glass keys without native keyboard jump.
 */
export default function Numpad({ onPress, compact = false, className = '' }) {
  return (
    <div className={`grid grid-cols-3 ${compact ? 'gap-1.5' : 'gap-2.5'} ${className}`}>
      {KEYS.map((k) => {
        const isSym = k === 'C' || k === '←'
        return (
          <button
            key={k}
            type="button"
            onClick={() => onPress(k)}
            aria-label={k === '←' ? 'Стереть' : k === 'C' ? 'Очистить сумму' : k}
            style={{ background: 'var(--qg-key)', touchAction: 'manipulation' }}
            className={`flex ${compact ? 'h-11' : 'h-[53px] max-[360px]:h-[48px]'} items-center justify-center rounded-[16px] border border-white/[0.04] transition-[background-color,transform] duration-100 hover:bg-white/[0.1] active:scale-95 active:bg-white/[0.13] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)] ${
              isSym
                ? 'text-[22px] font-medium text-[var(--qg-secondary)]'
                : 'text-[26px] font-medium tracking-[-0.01em] text-[var(--qg-primary)]'
            }`}
          >
            {k === '←' ? <Delete className="h-[24px] w-[24px] text-[var(--qg-primary)]" strokeWidth={1.9} /> : k}
          </button>
        )
      })}
    </div>
  )
}

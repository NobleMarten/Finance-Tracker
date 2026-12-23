import { useRef, useState } from 'react'
import { CalendarDays, ChevronDown } from 'lucide-react'
import { dayLabel, minDateInput, todayInput } from '../utils/date'
import DatePicker from './DatePicker'
import { cn } from '@/lib/utils'

/**
 * QuietGlass date chip (matches `addExpense.date`), with optional sibling
 * quick chips (`extraChips`, e.g. «Вчера» and «Повторить» in AddExpense).
 */
export default function DateChip({
  value,
  onChange,
  changed,
  onReset,
  resetLabel = 'Сбросить',
  extraChips = null,
  compact = false,
}) {
  const trigger = useRef(null)
  const [open, setOpen] = useState(false)
  const label = dayLabel(value)[0].toUpperCase() + dayLabel(value).slice(1)

  return (
    <div
      className={cn(
        compact ? 'mt-2 [&>button]:h-9 [&>button]:rounded-[14px]' : 'mt-3',
        'flex flex-shrink-0 flex-wrap items-center gap-2 max-[380px]:gap-1 max-[380px]:[&>button]:px-2 max-[380px]:[&>button]:text-[12px] max-[380px]:[&>button]:gap-1',
      )}
    >
      <button
        type="button"
        ref={trigger}
        onClick={() => setOpen(true)}
        aria-label={`Дата расхода: ${dayLabel(value)}. Изменить`}
        aria-haspopup="dialog"
        style={{
          background: 'var(--qg-dateBg)',
          color: 'var(--qg-dateText)',
          touchAction: 'manipulation',
        }}
        className={cn(
          'flex h-[42px] items-center gap-2 rounded-[16px] px-3.5 text-[14px] font-semibold tracking-[-0.01em] transition-[filter,transform] duration-150 hover:brightness-110 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]',
          changed
            ? 'border border-[var(--qg-accent)]/45'
            : 'border border-white/[0.06]',
        )}
      >
        <CalendarDays className="h-[18px] w-[18px] shrink-0" style={{ color: 'var(--qg-dateIcon)' }} strokeWidth={2} />
        <span>{label}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-85" style={{ color: 'var(--qg-dateIcon)' }} strokeWidth={2.2} />
      </button>

      {extraChips}

      {changed && onReset && !extraChips && (
        <button
          type="button"
          onClick={onReset}
          className="h-[42px] rounded-[16px] bg-white/[0.043] px-3.5 text-[13px] font-semibold text-[var(--qg-secondary)] transition-colors hover:bg-white/[0.08] hover:text-[var(--qg-primary)]"
        >
          {resetLabel}
        </button>
      )}

      {open && (
        <DatePicker
          value={value}
          min={minDateInput()}
          max={todayInput()}
          onSelect={onChange}
          onClose={() => setOpen(false)}
          onAfterClose={() => {
            const button = trigger.current
            if (button?.isConnected && !button.closest('[data-state="closed"], [inert]')) {
              button.focus({ preventScroll: true })
            }
          }}
        />
      )}
    </div>
  )
}

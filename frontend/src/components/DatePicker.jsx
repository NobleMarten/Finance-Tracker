import { haptic } from '../lib/haptics'
import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { toDateInput, todayInput } from '../utils/date'

const MONTHS = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
]

// Monday-first, matching how History already groups weeks.
const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate()

/** Monday-first column index for the 1st of the month. */
const leadingBlanks = (y, m) => (new Date(y, m, 1).getDay() + 6) % 7

/**
 * QuietGlass dark calendar modal replacing the native date picker.
 * Uses the same Radix focus stack as the parent form so Escape closes
 * only the calendar and restores focus to the date trigger.
 */
export default function DatePicker({ value, min, max, onSelect, onClose, onAfterClose }) {
  const [view, setView] = useState(() => {
    const [y, m] = value.split('-').map(Number)
    return { y, m: m - 1 }
  })
  const today = todayInput()
  const blanks = leadingBlanks(view.y, view.m)
  const total = daysInMonth(view.y, view.m)

  const cellDate = (day) => toDateInput(new Date(view.y, view.m, day))

  const shiftMonth = (delta) => {
    setView(v => {
      const d = new Date(v.y, v.m + delta, 1)
      return { y: d.getFullYear(), m: d.getMonth() }
    })
  }

  const prevBlocked = toDateInput(new Date(view.y, view.m, 0)) < min
  const nextBlocked = toDateInput(new Date(view.y, view.m + 1, 1)) > max

  const pick = (day) => {
    const d = cellDate(day)
    if (d < min || d > max) return
    haptic()
    onSelect(d)
    onClose()
  }

  const quick = (offsetDays) => {
    const d = new Date()
    d.setDate(d.getDate() - offsetDays)
    const s = toDateInput(d)
    if (s < min || s > max) return
    onSelect(s)
    onClose()
  }

  // Handle Escape locally without closing the parent form.
  const closeOnEscape = event => {
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    onClose()
  }

  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose() }}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-[400] flex items-center justify-center bg-[#0b091c]/70 px-6 animate-fade-in"
        >
          <Dialog.Content
            data-overlay="datepicker"
            onEscapeKeyDown={closeOnEscape}
            onKeyDown={closeOnEscape}
            aria-describedby={undefined}
            className="qg-popover max-h-[90dvh] w-full max-w-[320px] overflow-y-auto p-4 text-[var(--qg-primary)] outline-none animate-scale-in"
            onOpenAutoFocus={event => {
              const selected = event.target.querySelector('[aria-current="date"]:enabled')
              if (selected) {
                event.preventDefault()
                selected.focus()
              }
            }}
            onCloseAutoFocus={event => {
              event.preventDefault()
              onAfterClose?.()
            }}
          >
            <Dialog.Title className="sr-only">Выбор даты</Dialog.Title>

            {/* Month navigation */}
            <div className="mb-4 flex items-center justify-between">
              <NavButton dir="prev" disabled={prevBlocked} onClick={() => shiftMonth(-1)} />
              <div className="text-[15px] font-bold tracking-[-0.01em] text-[var(--qg-primary)]">
                {MONTHS[view.m]} {view.y}
              </div>
              <NavButton dir="next" disabled={nextBlocked} onClick={() => shiftMonth(1)} />
            </div>

            {/* Weekday header */}
            <div className="mb-1.5 grid grid-cols-7 gap-1">
              {WEEKDAYS.map(w => (
                <div
                  key={w}
                  className="flex h-6 items-center justify-center text-[11px] font-semibold text-[var(--qg-quiet)]"
                >
                  {w}
                </div>
              ))}
            </div>

            {/* Day grid */}
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: blanks }, (_, i) => <div key={`b${i}`} />)}
              {Array.from({ length: total }, (_, i) => {
                const day = i + 1
                const d = cellDate(day)
                const disabled = d < min || d > max
                const selected = d === value
                const isToday = d === today

                return (
                  <button
                    key={day}
                    type="button"
                    disabled={disabled}
                    onClick={() => pick(day)}
                    aria-current={selected ? 'date' : undefined}
                    className="flex h-9 items-center justify-center rounded-full text-[13px] tabular-nums transition-colors duration-100 hover:enabled:bg-white/[0.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)] disabled:opacity-30"
                    style={{
                      fontWeight: selected || isToday ? 700 : 500,
                      background: selected
                        ? 'linear-gradient(180deg, var(--qg-saveTop) 0%, var(--qg-button) 100%)'
                        : 'transparent',
                      color: selected
                        ? '#fff'
                        : disabled
                          ? 'var(--text-ghost)'
                          : isToday
                            ? 'var(--qg-accent)'
                            : 'var(--qg-primary)',
                      border: !selected && isToday
                        ? '1px solid var(--qg-accent)'
                        : '1px solid transparent',
                      cursor: disabled ? 'default' : 'pointer',
                    }}
                  >
                    {day}
                  </button>
                )
              })}
            </div>

            {/* Shortcuts */}
            <div className="mt-4 flex gap-2 border-t border-white/[0.08] pt-3">
              <QuickButton label="Сегодня" onClick={() => quick(0)} />
              <QuickButton label="Вчера" onClick={() => quick(1)} />
            </div>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function NavButton({ dir, disabled, onClick }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={dir === 'prev' ? 'Предыдущий месяц' : 'Следующий месяц'}
      className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.05] text-[var(--qg-secondary)] transition-colors hover:enabled:bg-white/[0.1] hover:enabled:text-[var(--qg-primary)] active:enabled:scale-90 disabled:opacity-25"
    >
      {dir === 'prev' ? <ChevronLeft className="h-4 w-4" strokeWidth={2.1} /> : <ChevronRight className="h-4 w-4" strokeWidth={2.1} />}
    </button>
  )
}

function QuickButton({ label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex-1 rounded-[12px] bg-white/[0.06] py-2.5 text-[13px] font-semibold text-[var(--qg-primary)] transition-colors hover:bg-white/[0.11] active:scale-[0.98]"
    >
      {label}
    </button>
  )
}

import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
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
 * Calendar overlay replacing the native date picker, which looks nothing like
 * the rest of the app and differs per browser.
 *
 * Rendered as a centered modal rather than a popover anchored to the chip: the
 * chip sits mid-screen in both the add and edit flows, so a dropdown would need
 * flip logic to avoid running off the bottom on short viewports.
 *
 * Use the same Radix focus stack as the parent form. The calendar gets
 * its own focus scope and Escape closes only the topmost dialog.
 *
 * `min`/`max` are inclusive `YYYY-MM-DD` bounds. Comparing them as strings is
 * safe — ISO dates sort chronologically as text.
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

  // A step is pointless if the whole target month falls outside the bounds.
  const prevBlocked = toDateInput(new Date(view.y, view.m, 0)) < min
  const nextBlocked = toDateInput(new Date(view.y, view.m + 1, 1)) > max

  const pick = (day) => {
    const d = cellDate(day)
    if (d < min || d > max) return
    navigator.vibrate?.(10)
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

  // Focus can reach a day before Radix installs the new top layer's document
  // listener. Handle the same key locally in that gap, without closing the form.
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
          className="fixed inset-0 z-[400] flex items-center justify-center px-6 animate-fade-in"
          style={{ background: 'var(--scrim)', backdropFilter: 'blur(2px)' }}
        >
          <Dialog.Content
            data-overlay="datepicker"
            onEscapeKeyDown={closeOnEscape}
            onKeyDown={closeOnEscape}
            aria-describedby={undefined}
            className="max-h-[90dvh] w-full max-w-[320px] overflow-y-auto rounded-3xl p-4 outline-none animate-scale-in"
            style={{ background: 'var(--bg-popover)', border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-pop)' }}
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
            <div className="flex items-center justify-between mb-4">
              <NavButton dir="prev" disabled={prevBlocked} onClick={() => shiftMonth(-1)} />
              <div
                className="text-[14px] font-bold tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                {MONTHS[view.m]} {view.y}
              </div>
              <NavButton dir="next" disabled={nextBlocked} onClick={() => shiftMonth(1)} />
            </div>

            {/* Weekday header */}
            <div className="grid grid-cols-7 gap-1 mb-1">
              {WEEKDAYS.map(w => (
                <div
                  key={w}
                  className="h-6 flex items-center justify-center text-[11px] font-semibold"
                  style={{ color: 'var(--text-tertiary)' }}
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
                    className="h-9 flex items-center justify-center disabled:opacity-40 text-[13px] tabular-nums transition-colors duration-100 hover:bg-[var(--bg-hover)]"
                    style={{
                      borderRadius: 'var(--radius-full)',
                      fontWeight: selected || isToday ? 700 : 500,
                      background: selected ? 'var(--accent)' : 'transparent',
                      color: selected
                        ? '#fff'
                        : disabled
                          ? 'var(--text-ghost)'
                          : isToday
                            ? 'var(--accent)'
                            : 'var(--text-secondary)',
                      border: !selected && isToday
                        ? '1px solid var(--accent)'
                        : '1px solid transparent',
                      boxShadow: 'none',
                      cursor: disabled ? 'default' : 'pointer',
                    }}
                  >
                    {day}
                  </button>
                )
              })}
            </div>

            {/* Shortcuts — backdating usually means "I forgot yesterday". */}
            <div
              className="flex gap-2 mt-4 pt-3"
              style={{ borderTop: '1px solid var(--border-subtle)' }}
            >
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
      className="w-8 h-8 flex items-center justify-center rounded-full transition-colors active:scale-90"
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-muted)',
        opacity: disabled ? 0.3 : 1,
        cursor: disabled ? 'default' : 'pointer',
      }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
        stroke="var(--text-secondary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {dir === 'prev' ? <polyline points="15 18 9 12 15 6" /> : <polyline points="9 18 15 12 9 6" />}
      </svg>
    </button>
  )
}

function QuickButton({ label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex-1 py-2.5 text-[12px] font-semibold transition-colors hover:bg-[var(--bg-hover)]"
      style={{
        borderRadius: 12,
        background: 'var(--bg-elevated)',
        color: 'var(--text-primary)',
        cursor: 'pointer',
      }}
    >
      {label}
    </button>
  )
}

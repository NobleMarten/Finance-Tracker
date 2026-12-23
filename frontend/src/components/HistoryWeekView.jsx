import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { api } from '../api/api'
import { useDisplay } from '../context/DisplayContext'
import { useExpensePage } from '../hooks/useExpensePage'
import { toDateInput } from '../utils/date'
import { fmtTime } from '../utils/format'
import { formatDisplayText } from '../utils/currency'
import MoneyAmount from './MoneyAmount'
import TxRow from './TxRow'
import TransactionPagination from './TransactionPagination'
import { cn } from '@/lib/utils'

const WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const BAR_MAX_H = 109

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

export function mondayOfWeek(date) {
  const d = startOfDay(date)
  const diff = (d.getDay() + 6) % 7
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - diff)
}

export function formatWeekRange(monday) {
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6)
  const thisYear = new Date().getFullYear()
  const sameYear = monday.getFullYear() === sunday.getFullYear()
  const sameMonth = sameYear && monday.getMonth() === sunday.getMonth()

  if (sameMonth) {
    const month = monday.toLocaleDateString('ru-RU', { month: 'long' })
    const dayMonth = `${monday.getDate()}–${sunday.getDate()} ${genitiveMonth(monday, month)}`
    return monday.getFullYear() === thisYear ? dayMonth : `${dayMonth} ${monday.getFullYear()}`
  }
  if (sameYear) {
    const left = monday.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
    const right = sunday.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
    const range = `${left} – ${right}`
    return monday.getFullYear() === thisYear ? range : `${range} ${monday.getFullYear()}`
  }
  const left = monday.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }).replace(' г.', '')
  const right = sunday.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' }).replace(' г.', '')
  return `${left} – ${right}`
}

function genitiveMonth(date) {
  // Formatting "1 <month>" in ru-RU produces the exact genitive form ("декабря", "ноября", ...).
  const full = new Date(date.getFullYear(), date.getMonth(), 2).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
  })
  return full.replace(/^\d+\s+/, '')
}

function formatDayCardTitle(date) {
  const weekday = date.toLocaleDateString('ru-RU', { weekday: 'long' })
  const dayMonth = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
  const cap = weekday[0].toUpperCase() + weekday.slice(1)
  return `${cap}, ${dayMonth}`
}

/**
 * QuietGlass Weekly History View (`weekPage` in index.elyx).
 * Uses ONE `api.getDailyTotals(weekFrom, weekTo)` request for both the 7 daily bars
 * and the exact full-week total (zero duplicate requests). Tapping any non-future
 * day updates only the selected day's operations card without changing weekTotal.
 */
export default function HistoryWeekView({
  offset,
  setOffset,
  transactions,
  boundary,
  historyReady,
  summaryRevision,
  swipe,
  onEdit,
  onAddExpense,
  desktop = false,
}) {
  const { currency, rate, hidden } = useDisplay()
  const today = useMemo(() => startOfDay(new Date()), [])
  const currentMonday = useMemo(() => mondayOfWeek(today), [today])

  const weekMonday = useMemo(() => {
    const d = new Date(currentMonday)
    d.setDate(d.getDate() - offset * 7)
    return d
  }, [currentMonday, offset])

  const weekFrom = useMemo(() => weekMonday.toISOString(), [weekMonday])
  const weekTo = useMemo(
    () => new Date(weekMonday.getFullYear(), weekMonday.getMonth(), weekMonday.getDate() + 7).toISOString(),
    [weekMonday],
  )
  const [attempt, setAttempt] = useState(0)
  const weekKey = `${weekFrom}:${summaryRevision}:${attempt}`

  const [weekState, setWeekState] = useState(null)
  useEffect(() => {
    const controller = new AbortController()
    setWeekState({ key: weekKey, daily: null, loading: true, error: null })
    api.getDailyTotals(weekFrom, weekTo, { signal: controller.signal })
      .then((daily) => {
        if (!Array.isArray(daily)) throw new Error('Сервер вернул некорректные итоги недели')
        if (!controller.signal.aborted) {
          setWeekState({ key: weekKey, daily, loading: false, error: null })
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setWeekState({ key: weekKey, daily: null, loading: false, error: error.message })
        }
      })
    return () => controller.abort()
  }, [weekFrom, weekTo, weekKey])

  const activeState = weekState?.key === weekKey ? weekState : null
  const days = useMemo(() => {
    const map = new Map((activeState?.daily ?? []).map(row => [row.date, row]))
    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(weekMonday.getFullYear(), weekMonday.getMonth(), weekMonday.getDate() + i)
      const dateStr = toDateInput(date)
      const entry = map.get(dateStr)
      return {
        index: i,
        date,
        dateStr,
        label: WEEKDAYS_SHORT[i],
        total: entry?.amount ?? 0,
        count: entry?.count ?? 0,
        future: date > today,
        isToday: date.getTime() === today.getTime(),
      }
    })
  }, [activeState?.daily, weekMonday, today])

  const weekTotal = activeState?.daily
    ? days.reduce((sum, d) => sum + d.total, 0)
    : null

  const defaultDayIndex = useMemo(() => {
    if (offset === 0) {
      const todayIdx = days.findIndex(d => d.isToday)
      if (todayIdx >= 0) return todayIdx
    }
    for (let i = days.length - 1; i >= 0; i--) {
      if (!days[i].future && days[i].total > 0) return i
    }
    const lastPast = days.findLastIndex(d => !d.future)
    return lastPast >= 0 ? lastPast : 0
  }, [days, offset])

  const [selection, setSelection] = useState({ weekFrom, index: null })
  const selectedIdx = selection.weekFrom === weekFrom && selection.index !== null
    ? selection.index
    : defaultDayIndex
  const selectedDay = days[selectedIdx] ?? days[0]

  const barRefs = useRef([])
  const selectDay = (idx) => {
    if (days[idx]?.future) return
    setSelection({ weekFrom, index: idx })
  }

  const onBarKeyDown = (event, idx) => {
    const selectable = days.filter(d => !d.future).map(d => d.index)
    const pos = selectable.indexOf(idx)
    if (pos < 0) return
    let nextIdx = null
    if (event.key === 'ArrowRight') nextIdx = selectable[(pos + 1) % selectable.length]
    else if (event.key === 'ArrowLeft') nextIdx = selectable[(pos + selectable.length - 1) % selectable.length]
    else if (event.key === 'Home') nextIdx = selectable[0]
    else if (event.key === 'End') nextIdx = selectable[selectable.length - 1]
    if (nextIdx === null) return
    event.preventDefault()
    selectDay(nextIdx)
    barRefs.current[nextIdx]?.focus()
  }

  const maxDayAmount = Math.max(1, ...days.map(d => d.total))
  const rangeLabel = formatWeekRange(weekMonday)

  // Determine whether in-memory `transactions` already cover `selectedDay`.
  const dayStart = selectedDay.date
  const dayEnd = useMemo(
    () => new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate() + 1),
    [dayStart],
  )
  const inMemoryComplete = historyReady && (!boundary || new Date(boundary) < dayStart)

  const inMemoryRows = useMemo(() => {
    if (!inMemoryComplete) return null
    return transactions
      .filter(t => t.ts >= dayStart && t.ts < dayEnd)
      .sort((a, b) => b.ts - a.ts)
  }, [inMemoryComplete, transactions, dayStart, dayEnd])

  const chartCard = (
    <div {...swipe} className="flex flex-col" style={swipe?.style}>
      {/* Week range navigation */}
      <div className="mb-4 flex items-center justify-between px-2">
        <button
          type="button"
          onClick={() => setOffset(o => o + 1)}
          aria-label="Предыдущая неделя"
          className="flex h-[44px] w-[44px] items-center justify-center rounded-full text-[var(--qg-primary)] transition-colors hover:bg-white/[0.06] active:scale-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
        >
          <ChevronLeft className="h-5 w-5" strokeWidth={2.1} />
        </button>
        <div className="min-w-0 px-2 text-center text-[16px] font-semibold tracking-[-0.01em] text-[var(--qg-primary)]">
          {rangeLabel}
        </div>
        <button
          type="button"
          onClick={() => setOffset(o => Math.max(0, o - 1))}
          disabled={offset === 0}
          aria-label="Следующая неделя"
          className="flex h-[44px] w-[44px] items-center justify-center rounded-full text-[var(--qg-primary)] transition-colors hover:enabled:bg-white/[0.06] active:enabled:scale-90 disabled:opacity-25 disabled:cursor-default focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
        >
          <ChevronRight className="h-5 w-5" strokeWidth={2.1} />
        </button>
      </div>

      {/* Weekly total + 7-bar chart card */}
      <div className="qg-stats-card p-[18px]">
        <div className="flex items-baseline justify-between gap-2">
          <div
            aria-live="polite"
            className="text-[29px] font-bold leading-tight tracking-[-0.03em] text-[var(--qg-primary)]"
          >
            {activeState?.loading && weekTotal === null
              ? <span className="skeleton inline-block h-8 w-36 align-middle" />
              : <MoneyAmount rub={weekTotal} />}
          </div>
          {offset === 0 && (
            <span className="text-[12px] font-medium text-[var(--qg-quiet)]">Текущая неделя</span>
          )}
        </div>

        {activeState?.error && (
          <div className="mt-2 text-[12px] text-[var(--qg-secondary)]">
            <p role="alert">Не удалось загрузить итоги недели: {activeState.error}</p>
            <button
              type="button"
              onClick={() => setAttempt(a => a + 1)}
              className="mt-1 font-semibold text-[var(--qg-accent)] underline"
            >
              Повторить
            </button>
          </div>
        )}

        {/* 7 day columns: Mon..Sun */}
        <div
          role="group"
          aria-label={`Расходы по дням недели ${rangeLabel}`}
          className="mt-4 grid grid-cols-7 gap-1"
        >
          {days.map((d) => {
            const isSelected = d.index === selectedIdx && !d.future
            const hasSpend = d.total > 0
            const barH = hidden
              ? (d.future ? 3 : 22)
              : d.future
                ? 3
                : hasSpend
                  ? Math.max(14, Math.round((d.total / maxDayAmount) * BAR_MAX_H))
                  : 5

            const dayAria = d.future
              ? `${formatDayCardTitle(d.date)} — будущая дата`
              : `${formatDayCardTitle(d.date)}: ${
                d.total === 0
                  ? '0 ₽, без расходов'
                  : formatDisplayText(d.total, { currency, rate, hidden })
              }`

            return (
              <button
                key={d.dateStr}
                ref={(el) => { barRefs.current[d.index] = el }}
                type="button"
                disabled={d.future}
                onClick={() => selectDay(d.index)}
                onKeyDown={(e) => onBarKeyDown(e, d.index)}
                aria-pressed={isSelected}
                aria-label={dayAria}
                className={cn(
                  'group flex flex-col items-center justify-end rounded-xl py-1 transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]',
                  d.future ? 'cursor-default opacity-35' : 'cursor-pointer',
                )}
              >
                <div className="flex w-full items-end justify-center" style={{ height: BAR_MAX_H + 8 }}>
                  <span
                    className="block w-[22px] sm:w-[24px] transition-[height,background,opacity] duration-200"
                    style={{
                      height: barH,
                      borderRadius: d.future ? 2 : hasSpend ? 7 : 3,
                      background: d.future
                        ? 'transparent'
                        : isSelected
                          ? 'linear-gradient(180deg, var(--qg-accent) 0%, var(--qg-plusTop) 55%, var(--qg-plusEnd) 100%)'
                          : hasSpend
                            ? 'linear-gradient(180deg, rgba(255,255,255,0.404) 0%, rgba(255,255,255,0.102) 100%)'
                            : 'rgba(255,255,255,0.16)',
                      border: d.future
                        ? '1px dashed rgba(255,255,255,0.34)'
                        : !hasSpend && isSelected
                          ? '1px solid var(--qg-accent)'
                          : 'none',
                    }}
                  />
                </div>
                <span
                  className={cn(
                    'mt-2.5 text-[13px] font-semibold leading-none tracking-[-0.01em]',
                    isSelected ? 'text-[var(--qg-accent)]' : 'text-[#bbb6c7]',
                  )}
                >
                  {d.label}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )

  const selectedDayCard = (
    <SelectedDayOperationsCard
      day={selectedDay}
      inMemoryRows={inMemoryRows}
      dayFrom={dayStart.toISOString()}
      dayTo={dayEnd.toISOString()}
      summaryRevision={summaryRevision}
      onEdit={onEdit}
      onAddExpense={onAddExpense}
    />
  )

  if (desktop) {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[380px_1fr] items-start">
        <div>{chartCard}</div>
        <div>{selectedDayCard}</div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-[22px]">
      {chartCard}
      {selectedDayCard}
    </div>
  )
}

function SelectedDayOperationsCard({
  day, inMemoryRows, dayFrom, dayTo, summaryRevision, onEdit, onAddExpense,
}) {
  const needsRemote = inMemoryRows === null && !day.future
  return (
    <section className="qg-glass-card px-4 pb-3 pt-4">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 className="min-w-0 truncate text-[16px] font-bold tracking-[-0.01em] text-[var(--qg-primary)]">
          {formatDayCardTitle(day.date)}
        </h2>
        <MoneyAmount
          rub={day.total}
          className="whitespace-nowrap text-[16px] font-bold tracking-[-0.01em] text-[var(--qg-accent)]"
        />
      </div>

      {needsRemote ? (
        <RemoteSelectedDayRows
          day={day}
          dayFrom={dayFrom}
          dayTo={dayTo}
          summaryRevision={summaryRevision}
          onEdit={onEdit}
          onAddExpense={onAddExpense}
        />
      ) : (
        <DayRowsBody
          day={day}
          rows={inMemoryRows ?? []}
          onEdit={onEdit}
          onAddExpense={onAddExpense}
        />
      )}
    </section>
  )
}

function RemoteSelectedDayRows({ day, dayFrom, dayTo, summaryRevision, onEdit, onAddExpense }) {
  const filter = useMemo(() => ({ from: dayFrom, to: dayTo }), [dayFrom, dayTo])
  const remote = useExpensePage(filter, summaryRevision)

  if (remote.loading) {
    return (
      <div role="status" className="py-6 text-center text-[13px] text-[var(--qg-quiet)]">
        Загружаем операции…
      </div>
    )
  }

  if (remote.error && !remote.loaded) {
    return (
      <div className="py-5 text-center">
        <p role="alert" className="text-[13px] text-[var(--danger)]">{remote.error}</p>
        <button
          type="button"
          onClick={remote.retry}
          className="mt-2 text-[13px] font-semibold text-[var(--qg-accent)] underline"
        >
          Повторить
        </button>
      </div>
    )
  }

  return (
    <>
      <DayRowsBody
        day={day}
        rows={remote.items}
        onEdit={onEdit}
        onAddExpense={onAddExpense}
      />
      {remote.hasMore && (
        <TransactionPagination
          count={remote.items.length}
          ready={remote.loaded}
          hasMore={remote.hasMore}
          loadingMore={remote.loadingMore}
          error={remote.error}
          onLoadMore={remote.loadMore}
          note="Остальные операции дня можно загрузить ниже."
          completeNote="Все операции дня загружены."
        />
      )}
    </>
  )
}

function DayRowsBody({ day, rows, onEdit, onAddExpense }) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center py-6 text-center">
        <p className="text-[14px] font-medium text-[var(--qg-quiet)]">
          {day.future ? 'Будущая дата' : 'В этот день трат нет'}
        </p>
        {!day.future && onAddExpense && (
          <button
            type="button"
            onClick={() => onAddExpense(day.dateStr)}
            className="qg-action-btn mt-3 inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold active:scale-95"
          >
            <Plus className="h-4 w-4" strokeWidth={2.3} />
            Добавить за {day.date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col">
      {rows.map((t, i) => (
        <TxRow
          key={t.id}
          t={t}
          meta={fmtTime(t.ts)}
          divider={i > 0}
          onClick={() => onEdit?.(t)}
        />
      ))}
    </div>
  )
}

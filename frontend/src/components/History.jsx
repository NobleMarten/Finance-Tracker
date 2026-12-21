import { useState, useCallback, useEffect, useMemo } from 'react'
import { fmtShort, fmtRub, fmtTime, scaledFontSize, titleOf } from '../utils/format'
import { plural } from '../utils/plural'
import { toDateInput } from '../utils/date'
import { avatarColor } from '../utils/avatar'
import { useSwipeNav } from '../hooks/useSwipeNav'
import { api } from '../api/api'
import CountUp from './CountUp'
import TransactionPagination from './TransactionPagination'
import PullToRefresh from './PullToRefresh'
import { CalendarDays } from 'lucide-react'
import { cn } from '@/lib/utils'

const SEGMENTS = ['День', 'Месяц', 'Год']
const DAY_MS = 86400000
const WEEK_LETTERS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']

/* ────────────────────────── periods ────────────────────────── */

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/** Whole calendar days between two local midnights; rounding absorbs DST hours. */
function daysBetween(a, b) {
  return Math.round((startOfDay(a) - startOfDay(b)) / DAY_MS)
}

function mondayOf(d) {
  const diff = d.getDay() === 0 ? 6 : d.getDay() - 1
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - diff)
}

const fmt = (d, opts) => d.toLocaleDateString('ru-RU', opts)

/**
 * `offset` counts periods back from the current one. Ends are built from the
 * calendar (23:59:59.999 of the last day), not `start + 24h`, so a DST switch
 * cannot leak a row into the neighbouring period.
 */
function getRange(seg, offset) {
  const now = new Date()
  const thisYear = now.getFullYear()

  if (seg === 0) {
    const start = new Date(thisYear, now.getMonth(), now.getDate() - offset)
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 23, 59, 59, 999)
    const opts = { day: 'numeric', month: 'long' }
    if (start.getFullYear() !== thisYear) opts.year = 'numeric'
    return {
      start,
      end,
      title: offset === 0 ? 'Сегодня' : offset === 1 ? 'Вчера' : fmt(start, { weekday: 'long' }),
      subtitle: fmt(start, opts),
      short: offset === 0 ? 'сегодня' : offset === 1 ? 'вчера' : fmt(start, { weekday: 'short' }),
      // Label used when this range is the comparison baseline (the previous period).
      vs: offset === 1 ? 'ко вчера' : offset === 2 ? 'к позавчера' : `к ${fmt(start, { day: 'numeric', month: 'short' })}`,
    }
  }

  if (seg === 1) {
    const start = new Date(thisYear, now.getMonth() - offset, 1)
    return {
      start,
      end: new Date(start.getFullYear(), start.getMonth() + 1, 0, 23, 59, 59, 999),
      title: fmt(start, { month: 'long' }),
      subtitle: String(start.getFullYear()),
      short: fmt(start, { month: 'short' }),
      vs: `к ${fmt(start, { month: 'short' }).replace('.', '')}`,
    }
  }

  const y = thisYear - offset
  return {
    start: new Date(y, 0, 1),
    end: new Date(y, 11, 31, 23, 59, 59, 999),
    title: String(y),
    subtitle: offset === 0 ? 'этот год' : null,
    short: String(y),
    vs: `к ${y}`,
  }
}

const inRange = (t, r) => t.ts >= r.start && t.ts <= r.end
const sum = (items) => items.reduce((s, t) => s + t.amount, 0)

/**
 * Splits an already newest-first list into display groups: one flat group for a
 * day, calendar weeks for a month, months for a year. Because the input is
 * sorted, groups come out newest-first too and need no second sort.
 */
function groupItems(seg, items) {
  if (seg === 0) return items.length ? [{ key: 'day', label: null, items, total: sum(items) }] : []

  const groups = []
  let cur = null
  for (const t of items) {
    let key, label
    if (seg === 1) {
      const mon = mondayOf(t.ts)
      const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6)
      key = toDateInput(mon)
      label = mon.getMonth() === sun.getMonth()
        ? `${mon.getDate()}–${sun.getDate()} ${fmt(mon, { month: 'short' })}`
        : `${fmt(mon, { day: 'numeric', month: 'short' })} – ${fmt(sun, { day: 'numeric', month: 'short' })}`
    } else {
      key = `${t.ts.getFullYear()}-${t.ts.getMonth()}`
      label = fmt(t.ts, { month: 'long' })
    }
    if (!cur || cur.key !== key) {
      cur = { key, label, items: [], total: 0 }
      groups.push(cur)
    }
    cur.items.push(t)
    cur.total += t.amount
  }
  return groups
}

/** Mon–Sun around the selected day, with each day's total for the strip chart. */
function buildWeek(daily, dayStart) {
  const today = new Date()
  const mon = mondayOf(dayStart)
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i)
    return { date, offset: daysBetween(today, date), total: 0 }
  })
  const totals = new Map(daily.map(row => [row.date, row.amount]))
  for (const day of days) day.total = totals.get(toDateInput(day.date)) ?? 0
  return days
}

function useHistoryData(transactions, seg, offset, boundary, ready) {
  return useMemo(() => {
    const range = getRange(seg, offset)
    const filtered = transactions.filter(t => inRange(t, range)).sort((a, b) => b.ts - a.ts)
    const prevRange = getRange(seg, offset + 1)
    const complete = ready && (!boundary || new Date(boundary) < range.start)

    return {
      range,
      complete,
      filtered,
      deltaLabel: prevRange.vs,
      groups: groupItems(seg, filtered),
    }
  }, [transactions, seg, offset, boundary, ready])
}

/* ────────────────────────── screen ────────────────────────── */

export default function History({
  transactions, loading, onDelete, onEdit, onRefresh, onAddExpense,
  view, onViewChange, desktop = false, pagination, nextCursor, summaryRevision,
}) {
  const { seg, offset } = view
  const listData = useHistoryData(transactions, seg, offset, nextCursor?.spent_at, pagination.ready)
  const [summary, setSummary] = useState(null)
  const [summaryAttempt, setSummaryAttempt] = useState(0)
  // The UI's inclusive calendar end becomes the API's exclusive upper bound.
  // Dates originate at local midnight, so toISOString preserves the user's
  // timezone boundaries, including DST, while sending unambiguous UTC instants.
  const from = listData.range.start.toISOString()
  const to = new Date(listData.range.end.getTime() + 1).toISOString()
  const previousFrom = getRange(seg, offset + 1).start.toISOString()
  const summaryKey = `${from}:${to}:${summaryRevision}:${summaryAttempt}`

  useEffect(() => {
    const controller = new AbortController()
    setSummary({ key: summaryKey, total: null, previousTotal: null, error: null, previousError: null })
    // Requests are independent: failure of the comparison never hides the
    // selected period's total. Late responses cannot overwrite another period.
    const requestTotal = async (start, end, field, errorField) => {
      try {
        const result = await api.getSummary(start, end, { signal: controller.signal })
        if (!Number.isFinite(result?.sum)) throw new Error('Сервер вернул некорректный итог периода')
        if (controller.signal.aborted) return
        setSummary(current => current?.key === summaryKey ? { ...current, [field]: result.sum } : current)
      } catch (error) {
        if (controller.signal.aborted) return
        setSummary(current => current?.key === summaryKey ? { ...current, [errorField]: error.message } : current)
      }
    }
    requestTotal(from, to, 'total', 'error')
    requestTotal(previousFrom, from, 'previousTotal', 'previousError')
    return () => controller.abort()
  }, [from, to, previousFrom, summaryKey])

  const [week, setWeek] = useState(null)
  const weekStart = mondayOf(listData.range.start)
  const weekFrom = weekStart.toISOString()
  const weekTo = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 7).toISOString()
  const weekKey = `${weekFrom}:${summaryRevision}:${summaryAttempt}`
  useEffect(() => {
    if (seg !== 0) return
    const controller = new AbortController()
    api.getDailyTotals(weekFrom, weekTo, { signal: controller.signal }).then(daily => {
      if (!Array.isArray(daily)) throw new Error('Сервер вернул некорректные итоги недели')
      if (!controller.signal.aborted) setWeek({ key: weekKey, daily, error: null })
    }).catch(error => {
      if (!controller.signal.aborted) setWeek({ key: weekKey, daily: null, error: error.message })
    })
    return () => controller.abort()
  }, [seg, weekFrom, weekTo, weekKey])

  const activeSummary = summary?.key === summaryKey ? summary : null
  const total = activeSummary?.total ?? null
  const previousTotal = activeSummary?.previousTotal ?? null
  const data = {
    ...listData,
    week: seg === 0 && week?.key === weekKey && week.daily ? buildWeek(week.daily, listData.range.start) : null,
    weekError: seg === 0 && week?.key === weekKey ? week.error : null,
    total,
    delta: total !== null && previousTotal > 0 ? Math.round((total - previousTotal) / previousTotal * 100) : null,
    summaryKey,
    summaryError: activeSummary?.error,
    comparisonError: activeSummary?.previousError,
    retrySummary: () => setSummaryAttempt(value => value + 1),
  }

  const setOffset = useCallback((next) => {
    onViewChange(v => ({ ...v, offset: typeof next === 'function' ? next(v.offset) : next }))
  }, [onViewChange])
  const handleSeg = (i) => onViewChange({ seg: i, offset: 0 })

  // Adding is offered only in the day view: there the target day is unambiguous.
  const onAdd = seg === 0 && onAddExpense ? () => onAddExpense(toDateInput(data.range.start)) : null

  // Swipe only on the hero card: on the whole screen, brushing the list while
  // scrolling kept flipping the period.
  const swipe = useSwipeNav({
    onPrev: () => setOffset(o => o + 1),
    onNext: offset > 0 ? () => setOffset(o => Math.max(0, o - 1)) : null,
  })

  // Arrow keys walk through periods — the desktop equivalent of the swipe.
  useEffect(() => {
    if (!desktop) return
    const onKey = (e) => {
      if (e.defaultPrevented || e.target.closest?.('input, textarea, select, [role=dialog], [contenteditable=true]')) return
      if (e.key === 'ArrowLeft') setOffset(o => o + 1)
      else if (e.key === 'ArrowRight') setOffset(o => Math.max(0, o - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [desktop, setOffset])

  const showSkeleton = loading && transactions.length === 0

  if (desktop) {
    return (
      <DesktopHistory
        pagination={pagination}
        seg={seg}
        onSeg={handleSeg}
        offset={offset}
        setOffset={setOffset}
        data={data}
        loading={showSkeleton}
        onAdd={onAdd}
        onDelete={onDelete}
        onEdit={onEdit}
      />
    )
  }

  return (
    <PullToRefresh onRefresh={onRefresh} className="flex flex-col flex-1 min-h-0 overflow-y-auto">
      {/* Navy header under the translucent status bar: title, segments and the
          period itself, flat — the same shape as the home screen. */}
      <header
        className="mesh hero on-navy flex-shrink-0 pb-10 text-white animate-fade-in"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 18px)' }}
      >
        <div className="px-5 flex items-center justify-between gap-4">
          <div className="text-[22px] font-bold tracking-tight">История</div>
          <Segments seg={seg} onSeg={handleSeg} onNavy />
        </div>
        <PeriodHero
          seg={seg}
          offset={offset}
          setOffset={setOffset}
          data={data}
          onAdd={onAdd}
          swipe={swipe}
          flat
        />
      </header>

      <section
        className="sheet-flow relative -mt-6 flex-1 rounded-t-[28px] bg-background px-4 pt-5"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 120px)' }}
      >
        {showSkeleton ? (
          <ListSkeleton />
        ) : data.filtered.length === 0 ? (
          data.complete ? <EmptyState seg={seg} onAdd={onAdd} /> : (
            <p className="py-8 text-center text-[14px] text-muted-foreground">
              В загруженной части истории трат за этот период нет.
            </p>
          )
        ) : (
          data.groups.map((g, gi) => (
            <Group key={g.key} group={g} partial={!data.complete} periodTotal={data.total} index={gi}>
              {g.items.map((t, i) => (
                <Row key={t.id} t={t} seg={seg} index={i} first={i === 0} onEdit={() => onEdit?.(t)} />
              ))}
            </Group>
          ))
        )}
        <TransactionPagination {...pagination} note={data.complete
          ? 'Можно загрузить более ранние периоды.'
          : 'Список трат за период загружен частично. Итог считается по всему периоду.'} />
      </section>
    </PullToRefresh>
  )
}

/* ────────────────────────── shared pieces ────────────────────────── */

function Segments({ seg, onSeg, desktop = false, onNavy = false }) {
  return (
    <div
      className={cn('relative flex p-1', onNavy && 'glass')}
      style={onNavy ? {
        borderRadius: 'var(--radius-sm)',
      } : {
        background: 'var(--bg-surface)',
        borderRadius: desktop ? 'var(--radius-md)' : 'var(--radius-sm)',
        border: '1px solid var(--border-subtle)',
        boxShadow: 'var(--shadow-surface)',
      }}
    >
      {/* Sliding thumb — one element that moves reads calmer than three that blink. */}
      <span
        aria-hidden
        className="absolute top-1 bottom-1 transition-transform duration-300 ease-out"
        style={{
          left: 4,
          width: `calc((100% - 8px) / ${SEGMENTS.length})`,
          transform: `translateX(${seg * 100}%)`,
          borderRadius: desktop ? 9 : 7,
          background: onNavy ? '#fff' : 'var(--accent)',
          boxShadow: '0 4px 10px -4px rgba(14,20,48,0.5)',
        }}
      />
      {SEGMENTS.map((lbl, i) => (
        <button
          key={lbl}
          aria-pressed={seg === i}
          onClick={() => onSeg(i)}
          className={`relative ${desktop ? 'w-20 py-1.5 text-[12px]' : 'w-16 py-1.5 text-[12px]'} font-semibold tracking-wide transition-colors duration-200 active:scale-95`}
          style={{ color: seg === i ? (onNavy ? '#1f2b4d' : '#fff') : (onNavy ? 'rgba(255,255,255,0.7)' : 'var(--text-tertiary)') }}
        >
          {lbl}
        </button>
      ))}
    </div>
  )
}

/**
 * The period card: navigation, the total, a comparison with the previous
 * period and — in the day view — the week strip and the add button.
 */
function PeriodHero({ seg, offset, setOffset, data, onAdd, swipe, desktop = false, flat = false }) {
  const { range, total, filtered, delta, deltaLabel, week } = data
  const count = filtered.length

  return (
    <div
      {...swipe}
      className="hero relative overflow-hidden animate-fade-in"
      style={flat ? swipe?.style : {
        ...swipe?.style,
        background: 'var(--hero-bg)',
        border: '1px solid var(--hero-border)',
        borderRadius: 'var(--radius-lg)',
        boxShadow: 'var(--hero-shadow)',
      }}
    >
      <div className={flat ? 'relative px-5 pt-5' : 'relative p-5'}>
        {/* Period navigation */}
        <div className="flex items-center gap-2">
          <PeriodBtn onClick={() => setOffset(o => o + 1)} label="Предыдущий период">
            <polyline points="15 18 9 12 15 6" />
          </PeriodBtn>
          <div key={`${seg}-${offset}`} className="flex-1 min-w-0 text-center animate-fade-in">
            <div className="text-[15px] font-semibold tracking-tight truncate capitalize" style={{ color: 'var(--text-primary)' }}>
              {range.title}
            </div>
            {range.subtitle && (
              <div className="text-[11px] font-medium mt-0.5" style={{ color: 'var(--text-tertiary)' }}>
                {range.subtitle}
              </div>
            )}
          </div>
          <PeriodBtn onClick={() => setOffset(o => Math.max(0, o - 1))} disabled={offset === 0} label="Следующий период">
            <polyline points="9 18 15 12 9 6" />
          </PeriodBtn>
        </div>

        {/* Total */}
        <div className="mt-5 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[12px] font-semibold mb-1.5" style={{ color: 'var(--text-tertiary)' }}>
              Потрачено за {SEGMENTS[seg].toLowerCase()}
            </div>
            <div
              className="whitespace-nowrap font-medium"
              style={{
                fontSize: scaledFontSize(total, desktop ? 34 : 36, 22, 7) + 'px',
                lineHeight: 1.1,
                letterSpacing: '-0.03em',
                fontWeight: 600,
                color: 'var(--text-primary)',
              }}
            >
              {total === null
                ? <span aria-label={data.summaryError ? 'Итог недоступен' : 'Итог загружается'}>—</span>
                : <CountUp key={data.summaryKey} value={total} format={fmtShort} />}
              <span className="text-[0.55em] ml-1" style={{ color: 'var(--text-tertiary)' }}>₽</span>
            </div>
            <div className="flex items-center flex-wrap gap-x-2 gap-y-1 mt-2">
              <span className="text-[12px]" style={{ color: 'var(--text-tertiary)' }}>
                {!data.complete && 'Загружено: '}{count} {plural(count, 'трата', 'траты', 'трат')}
              </span>
              {delta !== null && total > 0 && <DeltaPill delta={delta} label={deltaLabel} />}
              {total === null && !data.summaryError && <span role="status" className="text-[12px]">Считаем итог…</span>}
            </div>
            {(data.summaryError || data.comparisonError || data.weekError) && (
              <div className="mt-3 text-[12px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                <p role="alert">{data.summaryError
                  ? `Не удалось загрузить итог: ${data.summaryError}`
                  : data.comparisonError ? 'Сравнение с предыдущим периодом недоступно.' : 'Не удалось загрузить итоги недели.'}</p>
                <button type="button" onClick={data.retrySummary}
                  className="mt-1 rounded px-1 py-1 font-semibold underline underline-offset-4 focus-visible:outline focus-visible:outline-2">
                  Повторить
                </button>
              </div>
            )}
          </div>

          {onAdd && !desktop && (
            <button
              onClick={onAdd}
              aria-label={`Добавить расход: ${range.subtitle}`}
              className="flex-shrink-0 h-10 pl-3 pr-4 flex items-center gap-1.5 text-[13px] font-semibold transition-transform duration-150 active:scale-95"
              style={{
                borderRadius: 'var(--radius-full)',
                background: 'var(--accent)',
                color: 'var(--on-accent)',
                boxShadow: '0 6px 20px var(--accent-glow)',
              }}
            >
              <PlusGlyph />
              Добавить
            </button>
          )}
        </div>

        {week && <WeekStrip week={week} offset={offset} setOffset={setOffset} />}

        {onAdd && desktop && (
          <button
            onClick={onAdd}
            className="mt-5 w-full h-10 flex items-center justify-center gap-2 text-[13px] font-semibold transition-all duration-150 hover:brightness-110 active:scale-[0.98]"
            style={{
              borderRadius: 'var(--radius-md)',
              background: 'var(--accent)',
              color: 'var(--on-accent)',
              boxShadow: '0 4px 16px var(--accent-glow)',
            }}
          >
            <PlusGlyph />
            Добавить на {range.short}
          </button>
        )}
      </div>
    </div>
  )
}

function DeltaPill({ delta, label }) {
  // Spending more is the "bad" direction, so up is red and down is green.
  const up = delta > 0
  const flat = delta === 0
  return (
    <span
      className="inline-flex items-center gap-1 text-[11px] font-semibold px-1.5 py-0.5"
      style={{
        borderRadius: 6,
        background: flat ? 'var(--overlay)' : up ? 'var(--danger-soft)' : 'var(--success-soft)',
        color: flat ? 'var(--text-secondary)' : up ? 'var(--danger)' : 'var(--success)',
      }}
    >
      {flat ? '=' : up ? '↑' : '↓'} {Math.abs(delta)}%
      <span className="font-medium" style={{ opacity: 0.8 }}>{label}</span>
    </span>
  )
}

/** Seven bars for the selected day's week; tap one to jump to that day. */
function WeekStrip({ week, offset, setOffset }) {
  const max = Math.max(1, ...week.map(d => d.total))

  return (
    <div className="mt-5 pt-4 grid grid-cols-7 gap-1.5" style={{ borderTop: '1px solid var(--border-subtle)' }}>
      {week.map((d, i) => {
        const selected = d.offset === offset
        const future = d.offset < 0
        const isToday = d.offset === 0
        const h = d.total > 0 ? Math.max(4, Math.round((d.total / max) * 36)) : 2
        return (
          <button
            key={i}
            disabled={future}
            onClick={() => setOffset(d.offset)}
            aria-label={`${fmt(d.date, { day: 'numeric', month: 'long' })}: ${fmtRub(d.total)}`}
            aria-current={selected ? 'date' : undefined}
            className="flex flex-col items-center gap-1.5 py-1.5 transition-colors duration-150 disabled:cursor-default"
            style={{
              borderRadius: 10,
              background: selected ? 'var(--accent-soft)' : 'transparent',
              opacity: future ? 0.35 : 1,
            }}
          >
            <div className="h-9 w-full flex items-end justify-center">
              <div
                className="w-2.5 transition-all duration-300"
                style={{
                  height: h,
                  borderRadius: 3,
                  background: selected
                    ? 'var(--accent)'
                    : d.total > 0 ? 'rgb(var(--accent-rgb) / 0.35)' : 'var(--border-subtle)',
                }}
              />
            </div>
            <span className="text-[10px] font-semibold" style={{ color: selected ? 'var(--accent)' : 'var(--text-tertiary)' }}>
              {WEEK_LETTERS[i]}
            </span>
            <span
              className="text-[11px] leading-none tabular-nums"
              style={{
                fontWeight: selected || isToday ? 600 : 400,
                color: selected ? 'var(--accent)' : isToday ? 'var(--text-primary)' : 'var(--text-secondary)',
              }}
            >
              {d.date.getDate()}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/**
 * A titled card of rows. Month/Year groups get a header with the group total
 * and a thin bar showing its share of the whole period.
 */
function Group({ group, periodTotal, index, children, desktop = false, partial = false }) {
  const share = periodTotal > 0 ? group.total / periodTotal : 0

  return (
    <section className="mb-5 animate-fade-in" style={{ animationDelay: `${Math.min(index, 6) * 0.05}s` }}>
      {group.label && (
        <div className="px-1 mb-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-primary/[0.07] text-primary">
                <CalendarDays className="h-3.5 w-3.5" strokeWidth={2.2} />
              </span>
              <span className="truncate text-[14px] font-bold first-letter:uppercase" style={{ color: 'var(--text-primary)' }}>
                {group.label}
              </span>
              <span className="flex-shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                {group.items.length}
              </span>
            </div>
            <span className="text-[14px] font-bold whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
              {fmtRub(group.total)}
              {partial && <span className="block text-right text-[10px] font-normal text-muted-foreground">загружено</span>}
            </span>
          </div>
          <div className="mt-2 h-[3px] rounded-full overflow-hidden" style={{ background: 'var(--border-muted)' }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.max(2, share * 100)}%`, background: 'rgb(var(--accent-rgb) / 0.6)' }}
            />
          </div>
        </div>
      )}
      <div
        className={desktop ? '' : 'overflow-hidden'}
        style={desktop ? undefined : {
          background: 'var(--bg-surface)',
          borderRadius: 'var(--radius-md)',
          boxShadow: 'var(--shadow-surface)',
        }}
      >
        {children}
      </div>
    </section>
  )
}

function Avatar({ text, size = 40 }) {
  const c = avatarColor(text)
  return (
    <span aria-hidden="true"
      className="flex items-center justify-center flex-shrink-0 font-bold"
      style={{ width: size, height: size, borderRadius: 12, background: c.bg, color: c.fg, fontSize: 14 }}
    >
      {text?.trim() ? text.trim()[0].toUpperCase() : '—'}
    </span>
  )
}

function rowMeta(t, seg) {
  if (seg === 0) return fmtTime(t.ts)
  if (seg === 1) return `${fmt(t.ts, { weekday: 'short', day: 'numeric' })} · ${fmtTime(t.ts)}`
  return `${fmt(t.ts, { day: 'numeric', month: 'short' })} · ${fmtTime(t.ts)}`
}

/**
 * Строка списка: тап открывает экран редактирования, где и живёт удаление.
 *
 * Раньше здесь был свайп влево с корзиной под строкой. Он забирал себе
 * горизонтальные жесты почти на всей площади экрана и мешал главному — свайпу
 * по контейнеру, который переключает период. Двух конкурирующих горизонтальных
 * жестов на одном экране быть не должно, и смена даты нужнее.
 */
function Row({ t, seg, index, first, onEdit }) {
  return (
    <button
      type="button"
      onClick={onEdit}
      className="relative flex w-full items-center text-left focus-visible:-outline-offset-2 gap-3 px-3.5 py-3 cursor-pointer animate-fade-in transition-colors duration-150 active:bg-[var(--bg-hover)]"
      style={{ animationDelay: `${Math.min(index, 12) * 0.03}s` }}
    >
      {/* Divider inset past the avatar, iOS-list style */}
      {!first && (
        <span className="absolute top-0 right-0" style={{ left: 66, borderTop: '1px solid var(--border-subtle)' }} />
      )}
      <Avatar text={t.description} />
      <span className="flex flex-col flex-1 min-w-0">
        <span className="text-[14px] font-semibold truncate" style={{ color: t.description?.trim() ? 'var(--text-primary)' : 'var(--text-tertiary)' }}>
          {titleOf(t)}
        </span>
        <span className="text-[12px] font-medium mt-0.5" style={{ color: 'var(--text-tertiary)' }}>
          {rowMeta(t, seg)}
        </span>
      </span>
      <span className="text-[15px] font-semibold whitespace-nowrap" style={{ color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
        {fmtRub(t.amount)}
      </span>
    </button>
  )
}

function EmptyState({ seg, onAdd, desktop = false }) {
  const text = seg === 0 ? 'В этот день трат нет' : seg === 1 ? 'В этом месяце трат нет' : 'В этом году трат нет'
  return (
    <div className={`flex flex-col items-center justify-center ${desktop ? 'h-full py-20' : 'py-10'} animate-fade-in`}>
      <div
        className="w-14 h-14 flex items-center justify-center mb-4"
        style={{ borderRadius: 18, background: 'var(--accent-soft)' }}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
          strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent)' }}>
          <rect x="3" y="4" width="18" height="18" rx="3" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      </div>
      <p className="text-[15px] font-semibold" style={{ color: 'var(--text-primary)' }}>{text}</p>
      {onAdd ? (
        <button
          onClick={onAdd}
          className="mt-4 h-9 px-4 flex items-center gap-1.5 text-[13px] font-semibold transition-all duration-150 active:scale-95"
          style={{
            borderRadius: 'var(--radius-full)',
            color: '#fff',
            background: 'var(--accent)',
          }}
        >
          <PlusGlyph />
          Добавить
        </button>
      ) : (
        <p className="text-[12px] mt-1" style={{ color: 'var(--text-tertiary)' }}>
          {desktop ? 'Стрелки ← → листают периоды' : 'Свайпните карточку, чтобы листать периоды'}
        </p>
      )}
    </div>
  )
}

function PlusGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  )
}

function PeriodBtn({ onClick, disabled, label, children }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-full transition-all duration-150 active:scale-90 disabled:opacity-30 disabled:cursor-default hover:enabled:bg-[var(--bg-hover)]"
      style={{ color: 'var(--text-secondary)', background: 'var(--overlay)', border: '1px solid var(--border-subtle)' }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </button>
  )
}

function ListSkeleton() {
  return (
    <div
      className="animate-fade-in overflow-hidden"
      style={{ background: 'var(--bg-surface)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-surface)' }}
    >
      {[0, 1, 2, 3, 4].map(i => (
        <div key={i} className="flex items-center gap-3 px-3.5 py-3">
          <div className="skeleton w-10 h-10 flex-shrink-0" style={{ borderRadius: 12 }} />
          <div className="flex-1">
            <div className="skeleton h-3 mb-2" style={{ maxWidth: 140 }} />
            <div className="skeleton h-2.5 w-12" />
          </div>
          <div className="skeleton h-4 w-14 flex-shrink-0" />
        </div>
      ))}
    </div>
  )
}

/* ────────────────────────── desktop ────────────────────────── */

/**
 * Wide layout. The period card moves into a fixed side rail so it stays put
 * while the list scrolls, and the list itself gets a real table shape — time,
 * description, amount in aligned columns — instead of the phone's stacked row.
 */
function DesktopHistory({ pagination, seg, onSeg, offset, setOffset, data, loading, onAdd, onDelete, onEdit }) {
  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="mx-auto w-full max-w-5xl px-6 pt-8 flex flex-col flex-1 min-h-0">
        {/* Header */}
        <div className="flex items-center justify-between mb-6 flex-shrink-0 animate-fade-in">
          <h1 className="text-[26px] font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            История
          </h1>
          <Segments seg={seg} onSeg={onSeg} desktop />
        </div>

        <div className="flex gap-6 flex-1 min-h-0 pb-8">
          {/* Side rail */}
          <aside className="w-[300px] flex-shrink-0 flex flex-col gap-4 animate-fade-in delay-1">
            <PeriodHero seg={seg} offset={offset} setOffset={setOffset} data={data} onAdd={onAdd} desktop />
            <p className="text-[11px] leading-relaxed px-1" style={{ color: 'var(--text-ghost)' }}>
              Стрелки ← → переключают периоды
            </p>
          </aside>

          {/* List */}
          <section
            className="flex-1 min-w-0 flex flex-col animate-fade-in delay-2 overflow-hidden"
            style={{
              background: 'var(--bg-surface)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-surface)',
            }}
          >
            <div
              className="flex items-center gap-4 px-6 py-3 flex-shrink-0 text-[12px] font-semibold"
              style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-tertiary)' }}
            >
              <span className="w-10 flex-shrink-0" />
              <span className="flex-1 min-w-0">Описание</span>
              <span className="w-32 flex-shrink-0">{seg === 0 ? 'Время' : 'Дата'}</span>
              <span className="w-28 text-right flex-shrink-0">Сумма</span>
              <span className="w-8 flex-shrink-0" />
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-3 py-3">
              {loading ? (
                <ListSkeleton />
              ) : data.filtered.length === 0 ? (
                data.complete ? <EmptyState seg={seg} onAdd={onAdd} desktop /> : (
                  <p className="py-8 text-center text-[14px] text-muted-foreground">
                    В загруженной части истории трат за этот период нет.
                  </p>
                )
              ) : (
                data.groups.map((g, gi) => (
                  <div key={g.key} className="px-3">
                    <Group group={g} partial={!data.complete} periodTotal={data.total} index={gi} desktop>
                      {g.items.map((t, i) => (
                        <DesktopRow
                          key={t.id} t={t} seg={seg} index={i}
                          onEdit={() => onEdit?.(t)} onDelete={() => onDelete?.(t.id)}
                        />
                      ))}
                    </Group>
                  </div>
                ))
              )}
              <TransactionPagination {...pagination} note={data.complete
                ? 'Можно загрузить более ранние периоды.'
                : 'Список трат за период загружен частично. Итог считается по всему периоду.'} />
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

/**
 * Desktop list row. There is no swipe on a mouse, so delete lives behind a
 * hover-revealed button that arms itself on the first click — the same two-step
 * guard EditExpense uses.
 */
function DesktopRow({ t, seg, index, onEdit, onDelete }) {
  const [armed, setArmed] = useState(false)

  useEffect(() => {
    if (!armed) return
    const id = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(id)
  }, [armed])

  return (
    <div
      className="group flex items-center gap-4 -mx-3 px-3 rounded-xl animate-fade-in transition-colors duration-150 hover:bg-[var(--bg-elevated)]"
      style={{ animationDelay: `${Math.min(index, 12) * 0.025}s` }}
    >
      <button type="button" onClick={onEdit} className="flex min-w-0 flex-1 items-center gap-4 rounded-lg py-2.5 text-left">
        <Avatar text={t.description} />
        <span className="text-[14px] flex-1 min-w-0 font-semibold truncate" style={{ color: t.description?.trim() ? 'var(--text-primary)' : 'var(--text-tertiary)' }}>
          {titleOf(t)}
        </span>
        <span className="text-[12px] font-medium w-32 flex-shrink-0" style={{ color: 'var(--text-tertiary)' }}>
          {rowMeta(t, seg)}
        </span>
        <span
          className="text-[15px] font-semibold whitespace-nowrap w-28 text-right flex-shrink-0"
          style={{ color: 'var(--text-primary)', letterSpacing: '-0.01em' }}
        >
          {fmtRub(t.amount)}
        </span>
      </button>
      <button
        type="button"
        onClick={() => {
          if (armed) onDelete?.()
          else setArmed(true)
        }}
        aria-label={`${armed ? 'Подтвердить удаление' : 'Удалить расход'} — ${titleOf(t)}, ${fmtRub(t.amount)}`}
        title={armed ? 'Нажмите ещё раз, чтобы удалить' : 'Удалить'}
        className={`w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-lg transition-all duration-150 ${
          armed ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
        }`}
        style={{
          background: armed ? 'var(--danger-soft)' : 'transparent',
          color: armed ? 'var(--danger)' : 'var(--text-ghost)',
        }}
        onMouseEnter={e => { if (!armed) e.currentTarget.style.color = 'var(--text-secondary)' }}
        onMouseLeave={e => { if (!armed) e.currentTarget.style.color = 'var(--text-ghost)' }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
        </svg>
      </button>
    </div>
  )
}

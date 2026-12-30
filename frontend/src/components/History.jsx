import { useChartEntrance } from '../hooks/useChartEntrance'
import { haptic } from '../lib/haptics'
import { memo, useState, useCallback, useEffect, useMemo, useRef } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, ListChecks, Plus, Search, Trash2, X } from 'lucide-react'
import { fmtTime, titleOf } from '../utils/format'
import { formatDisplayText } from '../utils/currency'
import { categoryTotals, getCategoryMeta } from '../utils/categoryIcon'
import { plural } from '../utils/plural'
import { toDateInput, dayHeading } from '../utils/date'
import { useSwipeNav } from '../hooks/useSwipeNav'
import { useDisplay } from '../context/DisplayContext'
import { useReport } from '../hooks/useReports'
import { useExpensePage } from '../hooks/useExpensePage'
import MoneyAmount from './MoneyAmount'
import AnimatedTotal from './AnimatedTotal'
import TxRow, { CategoryTile, ExpenseTile } from './TxRow'
import HistoryWeekView, { mondayOfWeek } from './HistoryWeekView'
import TransactionPagination from './TransactionPagination'
import PullToRefresh from './PullToRefresh'
import { cn } from '@/lib/utils'

const SEGMENTS = ['День', 'Неделя', 'Месяц', 'Год']
const DAY_MS = 86400000
const WEEK_LETTERS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']

/* ────────────────────────── periods ────────────────────────── */

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

function daysBetween(a, b) {
  return Math.round((startOfDay(a) - startOfDay(b)) / DAY_MS)
}

const fmt = (d, opts) => d.toLocaleDateString('ru-RU', opts)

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
      vs: offset === 1 ? 'ко вчера' : offset === 2 ? 'к позавчера' : `к ${fmt(start, { day: 'numeric', month: 'short' })}`,
    }
  }

  if (seg === 1) {
    const mon = mondayOfWeek(now)
    mon.setDate(mon.getDate() - offset * 7)
    const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6, 23, 59, 59, 999)
    return {
      start: mon,
      end: sun,
      title: 'Неделя',
      subtitle: null,
      short: 'неделю',
      vs: 'к прошлой неделе',
    }
  }

  if (seg === 2) {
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

function groupItems(seg, items) {
  if (seg === 0) return items.length ? [{ key: 'day', label: null, items, total: sum(items) }] : []

  const groups = []
  let cur = null
  for (const t of items) {
    let key, label
    if (seg === 2) {
      const mon = mondayOfWeek(t.ts)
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

function buildWeek(daily, dayStart) {
  const today = new Date()
  const mon = mondayOfWeek(dayStart)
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
    if (seg === 1) return { range, filtered: [] }
    const filtered = transactions.filter(t => inRange(t, range)).sort((a, b) => b.ts - a.ts)
    const prevRange = getRange(seg, offset + 1)
    const complete = ready && (!boundary || new Date(boundary) < range.start)

    return {
      range,
      complete,
      filtered,
      deltaLabel: prevRange.vs,
    }
  }, [transactions, seg, offset, boundary, ready])
}

/* ────────────────────────── screen ────────────────────────── */

export default function History({
  transactions, loading, onDelete, onEdit, onRefresh, onAddExpense,
  reports, view, onViewChange, searchFocusSeq = 0, desktop = false, pagination, nextCursor, summaryRevision,
}) {
  const { seg, offset } = view
  const [searchOpen, setSearchOpen] = useState(searchFocusSeq > 0)
  const [query, setQuery] = useState('')
  const searchInputRef = useRef(null)
  const handledSeq = useRef(0)
  const selectButton = useRef(null)
  const [category, setCategory] = useState(null)
  // null means normal editing, an empty Set means selection with no rows checked.
  const [selection, setSelection] = useState(null)
  const selectMode = selection !== null

  const resetList = useCallback(() => {
    setCategory(null)
    setSelection(null)
  }, [])

  const finishSelection = useCallback(() => {
    setSelection(null)
    selectButton.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    if (searchFocusSeq > 0 && searchFocusSeq !== handledSeq.current) {
      handledSeq.current = searchFocusSeq
      resetList()
      setSearchOpen(true)
      requestAnimationFrame(() => searchInputRef.current?.focus({ preventScroll: true }))
    }
  }, [searchFocusSeq, resetList])

  const trimmedQuery = query.trim().toLowerCase()
  const searching = trimmedQuery.length > 0

  const searchResults = useMemo(() => {
    if (!searching) return []
    return transactions
      .filter(t => titleOf(t).toLowerCase().includes(trimmedQuery))
      .sort((a, b) => b.ts - a.ts)
  }, [transactions, searching, trimmedQuery])

  const listData = useHistoryData(transactions, seg, offset, nextCursor?.spent_at, pagination.ready)
  const from = listData.range.start.toISOString()
  const to = new Date(listData.range.end.getTime() + 1).toISOString()
  const needsRemotePeriod = seg !== 1 && pagination.ready && Boolean(nextCursor) && new Date(nextCursor.spent_at) >= listData.range.start
  const previousFrom = getRange(seg, offset + 1).start.toISOString()
  const weekStart = mondayOfWeek(listData.range.start)
  const weekTo = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 7).toISOString()

  // Day and week share one Monday–Sunday snapshot, including pending requests.
  const week = useReport(reports, 'getDailyTotals', seg <= 1 ? weekStart.toISOString() : null, weekTo)
  const summary = useReport(reports, 'getSummary', seg === 1 ? null : from, to)
  const previous = useReport(reports, 'getSummary', seg === 1 ? null : previousFrom, from)
  const total = summary.data?.sum ?? null
  const previousTotal = previous.data?.sum ?? null
  const data = {
    ...listData,
    revision: reports.revision,
    week: seg === 0 && week.data ? buildWeek(week.data, listData.range.start) : null,
    weekError: week.error,
    total,
    delta: total !== null && previousTotal > 0 ? Math.round((total - previousTotal) / previousTotal * 100) : null,
    summaryError: summary.error,
    comparisonError: previous.error,
    retrySummary: () => {
      if (summary.error) summary.retry()
      if (previous.error) previous.retry()
      if (week.error) week.retry()
    },
  }

  const setOffset = useCallback((next) => {
    const value = typeof next === 'function' ? next(offset) : next
    if (value === offset) return
    resetList()
    onViewChange({ seg, offset: value })
  }, [onViewChange, offset, seg, resetList])
  const handleSeg = (i) => {
    if (i !== seg || offset !== 0) resetList()
    onViewChange({ seg: i, offset: 0 })
  }

  const onAdd = seg === 0 && onAddExpense ? () => onAddExpense(toDateInput(data.range.start)) : null

  const swipe = useSwipeNav({
    onPrev: () => setOffset(o => o + 1),
    onNext: offset > 0 ? () => setOffset(o => Math.max(0, o - 1)) : null,
  })

  useEffect(() => {
    if (!desktop && !selectMode) return
    const onKey = (e) => {
      if (e.defaultPrevented || e.target.closest?.('input, textarea, select, [role=dialog], [contenteditable=true]')) return
      if (selectMode && e.key === 'Escape') finishSelection()
      if (!desktop) return
      if (e.key === 'ArrowLeft') setOffset(o => o + 1)
      else if (e.key === 'ArrowRight') setOffset(o => Math.max(0, o - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [desktop, setOffset, selectMode, finishSelection])

  const showSkeleton = loading && transactions.length === 0

  const toggleSearch = () => {
    if (searchOpen) {
      setQuery('')
      setSearchOpen(false)
    } else {
      resetList()
      setSearchOpen(true)
      requestAnimationFrame(() => searchInputRef.current?.focus({ preventScroll: true }))
    }
  }

  const searchBar = (
    <div className="relative flex items-center">
      <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--qg-quiet)]" strokeWidth={2} />
      <input
        ref={searchInputRef}
        type="search"
        value={query}
        onFocus={resetList}
        onChange={e => setQuery(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Escape') {
            if (query) setQuery('')
            else if (!desktop) setSearchOpen(false)
          }
        }}
        placeholder="Поиск по операциям…"
        aria-label="Поиск по операциям"
        className="h-11 w-full rounded-2xl border border-white/[0.11] bg-white/[0.048] pl-10 pr-10 text-[16px] lg:text-[14px] font-medium text-[var(--qg-primary)] outline-none placeholder:text-[var(--qg-quiet)] focus:border-[var(--qg-accent)]"
      />
      {query && (
        <button
          type="button"
          onClick={() => {
            setQuery('')
            searchInputRef.current?.focus({ preventScroll: true })
          }}
          aria-label="Очистить поиск"
          className="absolute right-1.5 flex h-8 w-8 items-center justify-center rounded-full text-[var(--qg-quiet)] hover:bg-white/[0.08] hover:text-[var(--qg-primary)]"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )

  const searchPanel = (
    <section className="qg-glass-card px-4 pb-3 pt-4">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <div className="text-[14px] font-bold text-[var(--qg-primary)]">
          Найдено: {searchResults.length}
        </div>
        <MoneyAmount
          rub={sum(searchResults)}
          className="text-[14px] font-bold text-[var(--qg-accent)]"
        />
      </div>
      {searchResults.length === 0 ? (
        <p className="py-6 text-center text-[14px] text-[var(--qg-quiet)]">
          По запросу «{query.trim()}» среди загруженных операций ничего не найдено.
        </p>
      ) : (
        <div className="flex flex-col">
          {searchResults.map((t, i) => (
            <TxRow
              key={t.id}
              t={t}
              meta={`${dayHeading(t.ts)}, ${fmtTime(t.ts)}`}
              divider={i > 0}
              onClick={() => onEdit?.(t)}
            />
          ))}
        </div>
      )}
      <TransactionPagination
        {...pagination}
        hint="Поиск идёт по загруженным операциям — при необходимости подгрузите более ранние."
      />
    </section>
  )

  const selectionToggle = !searching && seg !== 1 && (
    <button
      type="button" ref={selectButton}
      aria-label={selectMode ? 'Завершить выбор' : 'Выбрать операции'}
      aria-pressed={selectMode}
      onClick={() => setSelection(selectMode ? null : new Set())}
      className="qg-profile-btn flex h-11 w-11 items-center justify-center rounded-full text-[var(--qg-primary)] aria-pressed:text-[var(--qg-accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
    >
      {selectMode ? <X size={20} /> : <ListChecks size={21} />}
    </button>
  )

  const listProps = {
    seg, desktop, periodTotal: data.total, onAdd, onEdit, onDelete,
    category, setCategory, selection, setSelection, finishSelection,
  }
  const periodList = needsRemotePeriod
    ? <RemotePeriodGroups {...listProps} from={from} to={to} summaryRevision={summaryRevision} />
    : showSkeleton ? <ListSkeleton /> : <PeriodGroups {...listProps} items={data.filtered} />

  if (desktop) {
    return (
      <div className="flex flex-1 min-h-0 flex-col">
        <div className="mx-auto flex w-full max-w-5xl flex-1 min-h-0 flex-col px-6 pt-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-[26px] font-extrabold tracking-tight text-[var(--qg-primary)]">История</h1>
            <div className="flex items-center gap-3">
              {selectionToggle}
              <div className="w-[240px]">{searchBar}</div>
              <Segments seg={seg} onSeg={handleSeg} desktop />
            </div>
          </div>

          {searching ? (
            <div className="pb-12">{searchPanel}</div>
          ) : seg === 1 ? (
            <div className="pb-12">
              <HistoryWeekView
                offset={offset}
                setOffset={setOffset}
                transactions={transactions}
                boundary={nextCursor?.spent_at}
                historyReady={pagination.ready}
                week={week}
                weekMonday={listData.range.start}
                summaryRevision={summaryRevision}
                onEdit={onEdit}
                onAddExpense={onAddExpense}
                desktop
              />
            </div>
          ) : (
            <div className="flex flex-1 min-h-0 gap-6 pb-8">
              <aside className="flex w-[320px] flex-shrink-0 flex-col gap-4">
                <PeriodHero seg={seg} offset={offset} setOffset={setOffset} data={data} onAdd={onAdd} desktop />
                <p className="px-1 text-[11px] leading-relaxed text-[var(--qg-quiet)]">
                  Стрелки ← → переключают периоды
                </p>
              </aside>

              <section className="qg-glass-card flex flex-1 min-w-0 flex-col overflow-hidden">
                <div className="flex flex-shrink-0 items-center gap-4 border-b border-white/[0.08] px-6 py-3 text-[12px] font-semibold text-[var(--qg-quiet)]">
                  <span className="w-10 flex-shrink-0" />
                  <span className="min-w-0 flex-1">Описание</span>
                  <span className="w-32 flex-shrink-0">{seg === 0 ? 'Время' : 'Дата'}</span>
                  <span className="w-28 flex-shrink-0 text-right">Сумма</span>
                  <span className="w-8 flex-shrink-0" />
                </div>

                <div className="min-h-0 flex-1 scroll-pb-20 overflow-y-auto px-3 py-3">
                  {periodList}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <PullToRefresh onRefresh={onRefresh} className="flex min-h-0 flex-1 flex-col scroll-pb-32 overflow-y-auto">
      <div
        className="flex flex-col px-[19px]"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 14px)' }}
      >
        {/* Mobile header: centered ExtraBold title + search toggle on right */}
        <div className="grid grid-cols-[44px_1fr_44px] items-center">
          {selectionToggle || <div aria-hidden="true" className="h-11 w-11" />}
          <h1 className="text-center text-[21px] font-extrabold tracking-[-0.01em] text-[var(--qg-primary)]">
            История
          </h1>
          <button
            type="button"
            onClick={toggleSearch}
            aria-label={searchOpen ? 'Закрыть поиск' : 'Поиск по операциям'}
            aria-expanded={searchOpen}
            className="qg-profile-btn flex h-[44px] w-[44px] items-center justify-center rounded-full text-[var(--qg-primary)] transition-transform active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
          >
            {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
          </button>
        </div>

        {/* 4-segment QuietGlass pill: День | Неделя | Месяц | Год */}
        <div className="mt-4">
          <Segments seg={seg} onSeg={handleSeg} />
        </div>

        {/* Collapsible search input */}
        {searchOpen && (
          <div className="mt-3 animate-fade-in">
            {searchBar}
          </div>
        )}

        {/* Body */}
        <div className="mt-5">
          {searching ? (
            searchPanel
          ) : seg === 1 ? (
            <HistoryWeekView
              offset={offset}
              setOffset={setOffset}
              transactions={transactions}
              boundary={nextCursor?.spent_at}
              historyReady={pagination.ready}
              week={week}
              weekMonday={listData.range.start}
              summaryRevision={summaryRevision}
              swipe={swipe}
              onEdit={onEdit}
              onAddExpense={onAddExpense}
            />
          ) : (
            <div className="flex flex-col gap-5">
              <PeriodHero
                seg={seg}
                offset={offset}
                setOffset={setOffset}
                data={data}
                onAdd={onAdd}
                swipe={swipe}
              />

              {periodList}
            </div>
          )}
        </div>
      </div>

      {/* Scroll clearance above floating BottomNav */}
      <div
        aria-hidden="true"
        className="flex-shrink-0"
        style={{ height: 'var(--dock-clearance)' }}
      />
    </PullToRefresh>
  )
}

/* ────────────────────────── shared pieces ────────────────────────── */

/**
 * Direct range-scoped keyset loader for periods whose rows are not fully covered
 * by the initial in-memory global page (e.g. jumping to an older month or viewing
 * a period with >50 expenses). Streams subsequent pages via IntersectionObserver.
 */
function RemotePeriodGroups({ from, to, summaryRevision, ...listProps }) {
  const page = useExpensePage({ from, to }, summaryRevision, 50)

  if (page.loading && !page.loaded) return <ListSkeleton />
  if (page.error && !page.loaded) {
    return (
      <div className="qg-glass-card flex flex-col items-center gap-3 px-5 py-8 text-center">
        <p role="alert" className="text-[13px] text-[var(--danger)]">{page.error}</p>
        <button
          type="button"
          onClick={page.retry}
          className="rounded-full border border-white/[0.12] bg-white/[0.06] px-4 py-2 text-[13px] font-semibold text-[var(--qg-primary)] transition-colors hover:bg-white/[0.1]"
        >
          Повторить
        </button>
      </div>
    )
  }
  return (
    <PeriodGroups {...listProps} items={page.items} partial={page.hasMore}>
      <TransactionPagination
        ready={page.loaded}
        hasMore={page.hasMore}
        loadingMore={page.loadingMore}
        error={page.error}
        onLoadMore={page.loadMore}
      />
    </PeriodGroups>
  )
}

function PeriodGroups({
  items, seg, desktop, periodTotal, onAdd, onEdit, onDelete, partial, children,
  category, setCategory, selection, setSelection, finishSelection,
}) {
  const categories = useMemo(() => items.length >= 2 ? categoryTotals(items) : [], [items])
  const showChips = categories.some(cat => cat.key !== 'neutral')
  const active = showChips && categories.some(cat => cat.key === category) ? category : null
  const visible = useMemo(() => active
    ? items.filter(t => getCategoryMeta(t.description).key === active)
    : items, [items, active])
  const groups = useMemo(() => groupItems(seg, visible), [seg, visible])

  const toggleRow = useCallback(t => {
    setSelection(previous => {
      const next = new Set(previous)
      if (next.has(t.id)) next.delete(t.id)
      else next.add(t.id)
      return next
    })
  }, [setSelection])

  return (
    <>
      {showChips && <CategoryFilters categories={categories} active={active} onChange={setCategory} partial={partial} />}
      {!items.length && <EmptyState seg={seg} onAdd={onAdd} desktop={desktop} />}
      {groups.map(g => (
        <Group key={g.key} group={g} partial={partial} periodTotal={periodTotal} desktop={desktop}>
          {g.items.map((t, i) => (
            <PeriodRow key={t.id} t={t} seg={seg} desktop={desktop} divider={i > 0}
              selected={selection?.has(t.id)} onClick={selection ? toggleRow : onEdit} onDelete={onDelete} />
          ))}
        </Group>
      ))}
      {children}
      {selection && (
        <SelectionSummaryBar selected={items.filter(t => selection.has(t.id))} visible={visible}
          selection={selection} setSelection={setSelection} onFinish={finishSelection} />
      )}
    </>
  )
}

// A selection change should not reformat dates and currency for every loaded row.
const PeriodRow = memo(function PeriodRow({ t, seg, desktop, selected, divider, onClick, onDelete }) {
  const handleClick = () => onClick?.(t)
  return desktop
    ? <DesktopRow t={t} seg={seg} selected={selected} onClick={handleClick} onDelete={() => onDelete?.(t.id)} />
    : <TxRow t={t} meta={rowMeta(t, seg)} divider={divider} selected={selected} onClick={handleClick} />
})

function CategoryFilters({ categories, active, onChange, partial }) {
  const chip = 'flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.045] px-3 text-[13px] font-semibold text-[var(--qg-secondary)] aria-pressed:border-[var(--qg-accent)] aria-pressed:bg-[var(--accent-soft)] aria-pressed:text-[var(--qg-primary)] hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--qg-accent)]'
  return (
    <div className="min-w-0 lg:mb-4">
      {partial && <p className="mb-1.5 text-[12px] text-[var(--qg-quiet)]">По загруженным операциям</p>}
      <div role="group" aria-label="Категории расходов" className="flex gap-2 overflow-x-auto overscroll-x-contain no-scrollbar pb-1">
        <button type="button" className={chip} aria-pressed={!active} onClick={() => onChange(null)}>Все</button>
        {categories.map(cat => (
          <button key={cat.key} type="button" aria-pressed={active === cat.key} className={cn(chip, 'pl-1.5')}
            onClick={() => onChange(active === cat.key ? null : cat.key)}>
            <CategoryTile meta={cat} size={26} rounded={10} iconSize={15} />
            {cat.label}
            <MoneyAmount rub={cat.total} className="text-[var(--qg-primary)]" />
          </button>
        ))}
      </div>
    </div>
  )
}

function SelectionSummaryBar({ selected, visible, selection, setSelection, onFinish }) {
  const count = selected.length
  const all = visible.length > 0 && visible.every(t => selection.has(t.id))
  const selectAll = () => {
    const next = new Set(selection)
    for (const t of visible) next.add(t.id)
    setSelection(next)
  }
  return (
    <div role="group" aria-label="Выбранные операции"
      className="qg-popover sticky bottom-6 z-10 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-3 py-2 text-[13px] font-semibold lg:bottom-0 lg:px-4">
      <div role="status" aria-atomic="true" className="flex grow flex-wrap items-baseline justify-between gap-x-2 px-1 lg:grow-0">
        <span className="text-[var(--qg-secondary)]">{count} {plural(count, 'трата', 'траты', 'трат')}</span>
        <MoneyAmount rub={sum(selected)} className="text-[16px] font-bold text-[var(--qg-primary)]" />
      </div>
      <div className="flex w-full items-center justify-between gap-1 text-[var(--qg-accent)] lg:w-auto lg:gap-3">
        <button type="button" disabled={all || !visible.length} onClick={selectAll}
          className="min-h-10 rounded-xl px-1 disabled:opacity-50">Выбрать все</button>
        <button type="button" disabled={!count} onClick={() => setSelection(new Set())}
          className="min-h-10 rounded-xl px-1 disabled:opacity-50">Сбросить</button>
        <button type="button" onClick={onFinish} className="qg-action-btn min-h-10 rounded-full px-3">Готово</button>
      </div>
    </div>
  )
}

function Segments({ seg, onSeg, desktop = false }) {
  return (
    <div
      className={cn(
        'grid h-[46px] grid-cols-4 items-center rounded-[23px] border border-white/[0.118] bg-white/[0.043] p-1',
        desktop && 'w-[340px]',
      )}
      role="group"
      aria-label="Период истории"
    >
      {SEGMENTS.map((lbl, i) => {
        const active = seg === i
        return (
          <button
            key={lbl}
            type="button"
            aria-pressed={active}
            onClick={() => onSeg(i)}
            className={cn(
              'h-[38px] rounded-[19px] px-1 text-[13px] sm:text-[14px] font-semibold tracking-[-0.01em] transition-colors duration-150 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]',
              active
                ? 'border border-white/[0.118] bg-white/[0.122] text-[var(--qg-primary)]'
                : 'border border-transparent text-[var(--qg-quiet)] hover:text-[var(--qg-primary)]',
            )}
          >
            {lbl}
          </button>
        )
      })}
    </div>
  )
}

function PeriodHero({ seg, offset, setOffset, data, onAdd, swipe, desktop = false }) {
  const { hidden } = useDisplay()
  const { range, total, filtered, delta, deltaLabel, week } = data
  const count = filtered.length

  return (
    <div
      {...swipe}
      className="qg-stats-card relative overflow-hidden p-5"
      style={swipe?.style}
    >
      <div className="flex items-center gap-2">
        <PeriodBtn onClick={() => setOffset(o => o + 1)} label="Предыдущий период">
          <ChevronLeft className="h-4 w-4" strokeWidth={2.1} />
        </PeriodBtn>
        <div key={`${seg}-${offset}`} className="min-w-0 flex-1 text-center">
          <div className="truncate text-[15px] font-bold capitalize tracking-tight text-[var(--qg-primary)]">
            {range.title}
          </div>
          {range.subtitle && (
            <div className="mt-0.5 text-[12px] font-medium text-[var(--qg-quiet)]">
              {range.subtitle}
            </div>
          )}
        </div>
        <PeriodBtn onClick={() => setOffset(o => Math.max(0, o - 1))} disabled={offset === 0} label="Следующий период">
          <ChevronRight className="h-4 w-4" strokeWidth={2.1} />
        </PeriodBtn>
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1 text-[12px] font-semibold text-[var(--qg-quiet)]">
            Потрачено за {SEGMENTS[seg].toLowerCase()}
          </div>
          <div className="whitespace-nowrap text-[30px] font-bold leading-tight tracking-[-0.03em] text-[var(--qg-primary)]">
            {total === null
              ? <span aria-label={data.summaryError ? 'Итог недоступен' : 'Итог загружается'}>—</span>
              : <AnimatedTotal rub={total} revision={data.revision} />}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[12px] text-[var(--qg-quiet)]">
              {!data.complete && 'Загружено: '}{count} {plural(count, 'трата', 'траты', 'трат')}
            </span>
            {!hidden && delta !== null && total > 0 && <DeltaPill delta={delta} label={deltaLabel} />}
            {total === null && !data.summaryError && <span role="status" className="text-[12px] text-[var(--qg-quiet)]">Считаем итог…</span>}
          </div>
          {(data.summaryError || data.comparisonError || data.weekError) && (
            <div className="mt-3 text-[12px] leading-relaxed text-[var(--qg-secondary)]">
              <p role="alert">
                {data.summaryError
                  ? `Не удалось загрузить итог: ${data.summaryError}`
                  : data.comparisonError
                    ? 'Сравнение с предыдущим периодом недоступно.'
                    : 'Не удалось загрузить итоги недели.'}
              </p>
              <button
                type="button"
                onClick={data.retrySummary}
                className="mt-1 rounded px-1 py-1 font-semibold text-[var(--qg-accent)] underline underline-offset-4"
              >
                Повторить
              </button>
            </div>
          )}
        </div>

        {onAdd && !desktop && (
          <button
            type="button"
            onClick={onAdd}
            aria-label={`Добавить расход: ${range.subtitle}`}
            className="qg-action-btn flex h-10 flex-shrink-0 items-center gap-1.5 rounded-full pl-3 pr-4 text-[13px] font-semibold active:scale-95"
          >
            <Plus className="h-4 w-4" strokeWidth={2.4} />
            Добавить
          </button>
        )}
      </div>

      {week && <WeekStrip week={week} offset={offset} setOffset={setOffset} />}

      {onAdd && desktop && (
        <button
          type="button"
          onClick={onAdd}
          className="qg-action-btn mt-5 flex h-10 w-full items-center justify-center gap-2 rounded-2xl text-[13px] font-semibold active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" strokeWidth={2.4} />
          Добавить на {range.short}
        </button>
      )}
    </div>
  )
}

function DeltaPill({ delta, label }) {
  const up = delta > 0
  const flat = delta === 0
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold"
      style={{
        background: flat ? 'var(--overlay)' : up ? 'var(--danger-soft)' : 'var(--success-soft)',
        color: flat ? 'var(--text-secondary)' : up ? 'var(--danger)' : 'var(--success)',
      }}
    >
      {flat ? '=' : up ? '↑' : '↓'} {Math.abs(delta)}%
      <span className="font-medium opacity-85">{label}</span>
    </span>
  )
}

function WeekStrip({ week, offset, setOffset }) {
  const chart = useChartEntrance()
  const { currency, rate, hidden } = useDisplay()
  const max = Math.max(1, ...week.map(d => d.total))

  return (
    <div ref={chart} className="mt-5 grid grid-cols-7 gap-1 border-t border-white/[0.08] pt-4">
      {week.map((d, i) => {
        const selected = d.offset === offset
        const future = d.offset < 0
        const isToday = d.offset === 0
        const h = hidden
          ? (future ? 2 : 12)
          : d.total > 0
            ? Math.max(5, Math.round((d.total / max) * 34))
            : 2
        return (
          <button
            key={i}
            type="button"
            disabled={future}
            onClick={() => { if (!selected) haptic(); setOffset(d.offset) }}
            aria-label={`${fmt(d.date, { day: 'numeric', month: 'long' })}: ${formatDisplayText(d.total, { currency, rate, hidden })}`}
            aria-current={selected ? 'date' : undefined}
            className="flex flex-col items-center gap-1.5 rounded-xl py-1.5 transition-colors disabled:cursor-default"
            style={{
              background: selected ? 'rgba(255,255,255,0.08)' : 'transparent',
              opacity: future ? 0.35 : 1,
            }}
          >
            <div className={cn('flex h-9 w-full items-end justify-center', hidden && 'invisible')}>
              <div
                className="qg-bar w-2.5 rounded-[3px]"
                style={{
                  '--delay': `${i * 24}ms`,
                  height: h,
                  background: selected
                    ? 'var(--qg-accent)'
                    : d.total > 0 ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.12)',
                }}
              />
            </div>
            <span className="text-[10px] font-semibold" style={{ color: selected ? 'var(--qg-accent)' : 'var(--qg-quiet)' }}>
              {WEEK_LETTERS[i]}
            </span>
            <span
              className="text-[11px] leading-none tabular-nums"
              style={{
                fontWeight: selected || isToday ? 700 : 500,
                color: selected ? 'var(--qg-accent)' : isToday ? 'var(--qg-primary)' : 'var(--qg-secondary)',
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

function Group({ group, periodTotal, children, desktop = false, partial = false }) {
  const { hidden } = useDisplay()
  const share = periodTotal > 0 ? group.total / periodTotal : 0

  return (
    <section className={desktop ? 'mb-5 px-3' : ''}>
      {group.label && (
        <div className="mb-2.5 px-1">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-white/[0.07] text-[var(--qg-accent)]">
                <CalendarDays className="h-3.5 w-3.5" strokeWidth={2.1} />
              </span>
              <span className="truncate text-[14px] font-bold first-letter:uppercase text-[var(--qg-primary)]">
                {group.label}
              </span>
              <span className="flex-shrink-0 rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] font-semibold text-[var(--qg-secondary)]">
                {group.items.length}
              </span>
            </div>
            <div className="whitespace-nowrap text-right text-[14px] font-bold text-[var(--qg-primary)]">
              <MoneyAmount rub={group.total} />
              {partial && <span className="block text-[10px] font-normal text-[var(--qg-quiet)]">загружено</span>}
            </div>
          </div>
          <div hidden={hidden} className="mt-2 h-[3px] overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className="h-full rounded-full"
              style={{ width: `${Math.max(2, share * 100)}%`, background: 'var(--qg-accent)' }}
            />
          </div>
        </div>
      )}
      <div className={desktop ? '' : 'qg-glass-card px-4 py-1.5'}>
        {children}
      </div>
    </section>
  )
}

function rowMeta(t, seg) {
  if (seg === 0) return fmtTime(t.ts)
  if (seg === 2) return `${fmt(t.ts, { weekday: 'short', day: 'numeric' })} · ${fmtTime(t.ts)}`
  return `${fmt(t.ts, { day: 'numeric', month: 'short' })} · ${fmtTime(t.ts)}`
}

function EmptyState({ seg, onAdd, desktop = false }) {
  const text = seg === 0
    ? 'В этот день трат нет'
    : seg === 2
      ? 'В этом месяце трат нет'
      : 'В этом году трат нет'
  return (
    <div className={`qg-glass-card flex flex-col items-center justify-center text-center ${desktop ? 'h-full py-20' : 'px-5 py-10'}`}>
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.06] text-[var(--qg-accent)]">
        <CalendarDays className="h-5 w-5" strokeWidth={1.8} />
      </div>
      <p className="text-[15px] font-semibold text-[var(--qg-primary)]">{text}</p>
      {onAdd ? (
        <button
          type="button"
          onClick={onAdd}
          className="qg-action-btn mt-4 flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold active:scale-95"
        >
          <Plus className="h-4 w-4" strokeWidth={2.4} />
          Добавить
        </button>
      ) : (
        <p className="mt-1 text-[12px] text-[var(--qg-quiet)]">
          {desktop ? 'Стрелки ← → листают периоды' : 'Свайпните карточку, чтобы листать периоды'}
        </p>
      )}
    </div>
  )
}

function PeriodBtn({ onClick, disabled, label, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-white/[0.11] bg-white/[0.06] text-[var(--qg-primary)] transition-transform active:scale-90 disabled:cursor-default disabled:opacity-25 hover:enabled:bg-white/[0.12]"
    >
      {children}
    </button>
  )
}

function ListSkeleton() {
  return (
    <div className="qg-glass-card overflow-hidden px-4 py-2">
      {[0, 1, 2, 3, 4].map(i => (
        <div key={i} className="flex items-center gap-3 py-3">
          <div className="skeleton h-10 w-10 flex-shrink-0 rounded-[13px]" />
          <div className="flex-1">
            <div className="skeleton mb-2 h-3" style={{ maxWidth: 140 }} />
            <div className="skeleton h-2.5 w-14" />
          </div>
          <div className="skeleton h-4 w-16 flex-shrink-0" />
        </div>
      ))}
    </div>
  )
}

function DesktopRow({ t, seg, onClick, onDelete, selected }) {
  const [armed, setArmed] = useState(false)
  const { currency, rate, hidden } = useDisplay()

  useEffect(() => {
    if (selected !== undefined) {
      setArmed(false)
      return
    }
    if (!armed) return
    const id = setTimeout(() => setArmed(false), 3000)
    return () => clearTimeout(id)
  }, [armed, selected])

  return (
    <div className={cn('group -mx-3 flex items-center gap-4 rounded-xl px-3 transition-colors',
      selected ? 'bg-[var(--accent-soft)]' : 'hover:bg-white/[0.05]')}>
      <button type="button" onClick={onClick} aria-pressed={selected}
        className="qg-tx-row flex min-w-0 flex-1 items-center gap-4 rounded-lg py-2.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]">
        <ExpenseTile title={t.description} selected={selected} />
        <span className={cn('min-w-0 flex-1 truncate text-[14px] font-semibold', t.description?.trim() ? 'text-[var(--qg-primary)]' : 'text-[var(--qg-quiet)]')}>
          {titleOf(t)}
        </span>
        <span className="w-32 flex-shrink-0 text-[12px] font-medium text-[var(--qg-quiet)]">
          {rowMeta(t, seg)}
        </span>
        <MoneyAmount
          rub={t.amount}
          signed
          className="w-28 flex-shrink-0 whitespace-nowrap text-right text-[15px] font-semibold text-[var(--qg-primary)]"
        />
      </button>
      {selected !== undefined ? <span className="w-8 shrink-0" /> : <button
        type="button"
        onClick={() => {
          if (armed) onDelete?.()
          else setArmed(true)
        }}
        aria-label={`${armed ? 'Подтвердить удаление' : 'Удалить расход'} — ${titleOf(t)}, ${formatDisplayText(t.amount, { currency, rate, hidden })}`}
        title={armed ? 'Нажмите ещё раз, чтобы удалить' : 'Удалить'}
        className={cn(
          'flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg transition-all',
          armed ? 'bg-[var(--danger-soft)] text-[var(--danger)] opacity-100' : 'text-[var(--qg-quiet)] opacity-0 hover:text-[var(--qg-primary)] group-hover:opacity-100 focus:opacity-100',
        )}
      >
        <Trash2 className="h-4 w-4" strokeWidth={1.9} />
      </button>}
    </div>
  )
}

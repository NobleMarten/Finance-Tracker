import { usePreference, ACTIONS } from '../lib/preferences'
import { haptic } from '../lib/haptics'
import { forwardRef, useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  CalendarDays, CalendarMinus, Check, ChevronDown, ChevronRight, ChevronUp,
  Eye, EyeOff, Plus, Receipt, Repeat2, Search, Settings, UserRound, History, ChartColumn,
} from 'lucide-react'
import { useReport } from '../hooks/useReports'
import { useDisplay } from '../context/DisplayContext'
import PullToRefresh from './PullToRefresh'
import MoneyAmount from './MoneyAmount'
import BudgetPaceCard from './BudgetPaceCard'
import AnimatedTotal from './AnimatedTotal'
import TxRow, { CategoryTile } from './TxRow'
import { repeatPick } from '../utils/repeatPick'
import { dayHeading, toDateInput, yesterdayInput } from '../utils/date'
import { currentMonth, fmtTime, NO_TITLE, titleOf } from '../utils/format'
import { formatDisplayAmount, scaledHeroSize } from '../utils/currency'
import { cn } from '@/lib/utils'

const PERIODS = [
  { key: 'month', label: 'Месяц' },
  { key: 'week', label: 'Неделя' },
  { key: 'day', label: 'Сегодня' },
]

const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']

function usePeriods(transactions) {
  return useMemo(() => {
    const now = new Date()
    const d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const w0 = new Date(d0)
    w0.setDate(d0.getDate() - ((d0.getDay() + 6) % 7))
    const m0 = new Date(now.getFullYear(), now.getMonth(), 1)
    const sorted = [...transactions].sort((a, b) => b.ts - a.ts)
    return { now, sorted, w0, m0 }
  }, [transactions])
}

function headerDate(date) {
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
}

function recentMeta(ts) {
  return `${dayHeading(ts)}, ${fmtTime(ts)}`
}

function periodCaption(period) {
  if (period === 'week') return 'Потрачено за неделю'
  if (period === 'day') return 'Потрачено за сегодня'
  return `Потрачено за ${currentMonth()}`
}

export default function Dashboard({
  transactions, onEdit, onRefresh, onNavigate, onOpenSearch, onAdd, onOpenProfile, onOpenSettings,
  desktop = false, pagination, reports,
}) {
  const defaultPeriod = usePreference('period')
  const recent = usePreference('recent') ?? (desktop ? 10 : 8)
  const actions = usePreference('actions')
  const [period, setPeriod] = useState(defaultPeriod)
  useEffect(() => setPeriod(defaultPeriod), [defaultPeriod])
  const [currencyOpen, setCurrencyOpen] = useState(false)
  const [periodOpen, setPeriodOpen] = useState(false)
  const [usdHint, setUsdHint] = useState(false)

  const { now, sorted, w0, m0 } = usePeriods(transactions)
  const {
    currency, setCurrency, rate, rateAvailable, rateError, retryRate, hidden, toggleHidden, formatPlain,
  } = useDisplay()

  const current = useReport(reports, 'getStats', m0.getMonth() + 1, m0.getFullYear())
  const needsEarlier = w0 < m0 && (desktop || period === 'week')
  const earlier = useReport(reports, 'getStats', needsEarlier ? w0.getMonth() + 1 : null, w0.getFullYear())
  const summaryError = current.error || (needsEarlier && earlier.error)

  const summary = useMemo(() => {
    if (!current.data) return null
    const start = toDateInput(w0)
    const today = toDateInput(new Date())
    const weekRows = [...current.data.daily, ...(earlier.data?.daily ?? [])]
    return {
      totals: {
        month: current.data.currentmonth,
        week: w0 < m0 && !earlier.data
          ? null
          : weekRows.reduce((sum, row) => (row.date >= start && row.date <= today ? sum + row.amount : sum), 0),
        day: current.data.daily.find(row => row.date === today)?.amount ?? 0,
      },
    }
  }, [current.data, earlier.data, w0, m0])

  const displayedTotals = summary?.totals
  const value = displayedTotals?.[period] ?? null
  const recentItems = useMemo(() => sorted.slice(0, recent), [sorted, recent])
  const weekTx = useMemo(() => sorted.filter(t => t.ts >= w0).slice(0, 8), [sorted, w0])
  const repeat = useMemo(() => repeatPick(sorted), [sorted])

  const currencyBtnRef = useRef(null)
  const currencyMenuRef = useRef(null)
  const rubOptionRef = useRef(null)
  const usdOptionRef = useRef(null)
  const periodBtnRef = useRef(null)
  const periodMenuRef = useRef(null)

  const panelId = useId()
  const currencyMenuId = useId()
  const periodMenuId = useId()

  const closeCurrencyMenu = (restore = true) => {
    setCurrencyOpen(false)
    setUsdHint(false)
    if (restore) {
      currencyBtnRef.current?.focus({ preventScroll: true })
    }
  }

  const closePeriodMenu = (restore = true) => {
    setPeriodOpen(false)
    if (restore) {
      periodBtnRef.current?.focus({ preventScroll: true })
    }
  }

  const toggleCurrencyMenu = () => {
    setPeriodOpen(false)
    if (currencyOpen) {
      closeCurrencyMenu(true)
    } else {
      setUsdHint(false)
      setCurrencyOpen(true)
    }
  }

  const togglePeriodMenu = () => {
    setCurrencyOpen(false)
    if (periodOpen) {
      closePeriodMenu(true)
    } else {
      setPeriodOpen(true)
    }
  }

  // Focus active currency option on open; Escape / outside click dismisses cleanly.
  useEffect(() => {
    if (!currencyOpen) return
    const target = currency === 'USD' ? usdOptionRef.current : rubOptionRef.current
    target?.focus({ preventScroll: true })

    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeCurrencyMenu(true)
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const next = document.activeElement === rubOptionRef.current ? usdOptionRef.current : rubOptionRef.current
        next?.focus({ preventScroll: true })
      }
    }
    const onOutsideClick = (e) => {
      if (currencyMenuRef.current?.contains(e.target) || currencyBtnRef.current?.contains(e.target)) return
      closeCurrencyMenu(true)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('click', onOutsideClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('click', onOutsideClick)
    }
  }, [currencyOpen, currency])

  // Escape / outside click / arrow keys for period dropdown.
  useEffect(() => {
    if (!periodOpen) return
    periodMenuRef.current?.querySelector('[aria-selected=true]')?.focus({ preventScroll: true })
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closePeriodMenu(true)
      }
    }
    const onPointerDown = (e) => {
      if (periodMenuRef.current?.contains(e.target) || periodBtnRef.current?.contains(e.target)) return
      closePeriodMenu(true)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [periodOpen])

  const chooseCurrency = (next) => {
    if (next === 'USD' && !rateAvailable) {
      setUsdHint(true)
      retryRate()
      return
    }
    setCurrency(next)
    closeCurrencyMenu(true)
  }

  const movePeriodByKey = (event) => {
    const index = PERIODS.findIndex(p => p.key === period)
    const next = {
      ArrowRight: (index + 1) % PERIODS.length,
      ArrowLeft: (index + PERIODS.length - 1) % PERIODS.length,
      Home: 0,
      End: PERIODS.length - 1,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setPeriod(PERIODS[next].key)
  }

  const currentPeriodLabel = PERIODS.find(p => p.key === period)?.label ?? 'Месяц'
  const heroFormatted = formatDisplayAmount(value, { currency, rate, hidden, withSymbol: false })
  const maxSize = scaledHeroSize(value, { currency, rate, hidden, desktop })
  // Reserve the gutters and the currency trigger even for long, grouped totals.
  const textWidth = Math.max(1, (heroFormatted.main.length + heroFormatted.fraction.length) * 0.62)
  const heroFontSize = desktop || hidden ? maxSize : `min(${maxSize}px, calc((100vw - 130px) / ${textWidth}))`
  const currencyBtnAria = hidden
    ? `Валюта ${currency}, изменить валюту`
    : `${heroFormatted.main}${heroFormatted.fraction} ${currency}, изменить валюту`

  const quickActions = [
    {
      key: 'add',
      aria: 'Добавить расход',
      Icon: Plus,
      primary: true,
      onClick: () => onAdd?.(),
    },
    {
      key: 'yesterday',
      aria: 'Добавить расход за вчера',
      Icon: CalendarMinus,
      onClick: () => onAdd?.(yesterdayInput()),
    },
    {
      key: 'repeat',
      aria: repeat
        ? `Повторить: ${repeat.description || NO_TITLE}, ${formatPlain(repeat.amount)}`
        : 'Повторить трату',
      Icon: Repeat2,
      onClick: repeat ? () => onAdd?.(null, { amount: repeat.amount, description: repeat.description }) : null,
    },
    {
      key: 'search',
      aria: 'Поиск по операциям',
      Icon: Search,
      onClick: () => onOpenSearch?.(),
    },
    { key: 'history', aria: 'Открыть историю', Icon: History, onClick: () => onNavigate(1) },
    { key: 'stats', aria: 'Открыть статистику', Icon: ChartColumn, onClick: () => onNavigate(3) },
  ]

  const heroBlock = (
    <div className={cn('relative', desktop ? 'qg-stats-card px-8 pb-7 pt-7' : 'px-[19px]')}>
      {/* Mobile top bar: 44x44 profile button on left, local date strictly centered, settings on the right. */}
      {!desktop && (
        <div
          className="grid grid-cols-[44px_1fr_44px] items-center"
          style={{
            // Keep the icon and date clear of the iOS status bar fade.
            paddingTop: 'max(14px, min(4.5svh, 39px), calc(env(safe-area-inset-top) + 24px))',
            marginBottom: 'clamp(-8px, 0px - env(safe-area-inset-top), 0px)',
          }}
        >
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Профиль"
            className="qg-profile-btn flex h-[44px] w-[44px] items-center justify-center rounded-full text-[var(--qg-primary)] transition-transform duration-150 active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
          >
            <UserRound className="h-[22px] w-[22px]" strokeWidth={1.9} />
          </button>
          <div className="truncate text-center text-[17px] font-semibold tracking-[-0.01em] text-[#e5def0]">
            {headerDate(now)}
          </div>
          <button type="button" aria-label="Настройки" onClick={() => onOpenSettings('general')}
            className="qg-profile-btn flex h-11 w-11 items-center justify-center rounded-full text-[var(--qg-primary)] transition-transform active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]">
            <Settings size={22} strokeWidth={1.9} />
          </button>
        </div>
      )}

      {/* Period caption + Eye toggle */}
      <div className={cn('flex items-center justify-center gap-1', desktop ? 'mt-0' : 'mt-4')}>
        <span className="text-[14.5px] font-medium tracking-[-0.01em] text-[var(--qg-secondary)]">
          {periodCaption(period)}
        </span>
        <button
          type="button"
          onClick={toggleHidden}
          aria-label={hidden ? 'Показать финансовые суммы' : 'Скрыть финансовые суммы'}
          aria-pressed={hidden}
          className="flex h-[32px] w-[32px] items-center justify-center rounded-full text-[var(--qg-quiet)] transition-colors hover:bg-white/[0.06] hover:text-[var(--qg-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
        >
          {hidden
            ? <EyeOff className="h-[17px] w-[17px]" strokeWidth={1.9} />
            : <Eye className="h-[17px] w-[17px]" strokeWidth={1.9} />}
        </button>
      </div>

      {/* Centered total + Currency trigger (>=44px height) */}
      <div className={cn('relative mt-[2px] flex flex-col items-center', currencyOpen && 'z-40')}>
        <div
          role="tabpanel"
          id={panelId}
          aria-label={periodCaption(period)}
          tabIndex={0}
          className="flex max-w-full items-center justify-center gap-1.5 outline-none focus-visible:ring-2 focus-visible:ring-[var(--qg-accent)] rounded-2xl px-1"
        >
          <div
            aria-live="polite"
            className="whitespace-nowrap font-extrabold leading-[1.08] tracking-[-0.04em] tabular-nums text-[var(--qg-primary)]"
            style={{ fontSize: heroFontSize }}
          >
            {hidden ? (
              <span aria-label="Сумма скрыта">••••</span>
            ) : value === null ? (
              <span aria-label={summaryError ? 'Итог недоступен' : 'Итог загружается'}>
                —<span className="sr-only">{currency === 'USD' ? ' $' : ' ₽'}</span>
              </span>
            ) : (
              <AnimatedTotal
                revision={reports.revision}
                rub={value}
                withSymbol={false}
                fractionClassName="text-[#a19aa9]"
              />
            )}
          </div>

          <button
            ref={currencyBtnRef}
            type="button"
            onClick={toggleCurrencyMenu}
            aria-haspopup="dialog"
            aria-expanded={currencyOpen}
            aria-controls={currencyMenuId}
            aria-label={currencyBtnAria}
            className="relative z-40 flex min-h-[45px] flex-shrink-0 items-center gap-1 rounded-2xl px-2 text-[18px] font-semibold tracking-[-0.01em] text-[var(--qg-primary)] transition-colors hover:bg-white/[0.06] active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
          >
            <span>{currency}</span>
            {currencyOpen
              ? <ChevronUp className="h-[17px] w-[17px]" strokeWidth={2.2} />
              : <ChevronDown className="h-[17px] w-[17px]" strokeWidth={2.2} />}
          </button>
        </div>

        {/* Currency dropdown popover + dark gradient shade */}
        {currencyOpen && (
          <>
            <div
              aria-hidden="true"
              onClick={() => closeCurrencyMenu(true)}
              className="fixed inset-0 z-30"
              style={{
                background: 'linear-gradient(180deg, rgba(4,3,8,0.12) 0%, rgba(4,3,8,0.56) 30%, rgba(4,3,8,0.66) 100%)',
              }}
            />
            <div
              ref={currencyMenuRef}
              id={currencyMenuId}
              role="dialog"
              aria-label="Валюта отображения"
              className="qg-popover absolute top-full z-40 mt-2 w-[248px] max-w-[calc(100vw-32px)] p-[7px] animate-scale-in"
            >
              <CurrencyOption
                ref={rubOptionRef}
                symbol="₽"
                code="RUB"
                name="Российский рубль"
                active={currency === 'RUB'}
                onClick={() => chooseCurrency('RUB')}
              />
              <CurrencyOption
                ref={usdOptionRef}
                symbol="$"
                code="USD"
                name={rateAvailable ? 'Доллар США' : 'Доллар США · курс недоступен'}
                active={currency === 'USD'}
                unavailable={!rateAvailable}
                onClick={() => chooseCurrency('USD')}
              />
              {!rateAvailable && (usdHint || rateError) && (
                <div role="alert" className="mt-1.5 rounded-xl bg-white/[0.05] px-3 py-2 text-[12px] leading-snug text-[var(--qg-secondary)]">
                  <div>
                    Курс USD сейчас недоступен{rateError ? `: ${rateError}` : ''}. Суммы остаются в RUB.
                  </div>
                  <button
                    type="button"
                    onClick={retryRate}
                    className="mt-1 font-semibold text-[var(--qg-accent)] underline underline-offset-4"
                  >
                    Обновить курс
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {summaryError && (
          <div className="mt-2 text-center text-[12px] text-[var(--qg-secondary)]">
            <p role="alert">Не удалось загрузить итог: {summaryError}</p>
            <button
              type="button"
              onClick={() => {
                if (current.error) current.retry()
                if (needsEarlier && earlier.error) earlier.retry()
              }}
              className="mt-1 rounded px-2 py-0.5 font-semibold text-[var(--qg-accent)] underline"
            >
              Повторить
            </button>
          </div>
        )}
      </div>

      {/* Layered periodStrip tucked behind the quick actions glass panel */}
      <div className={cn('relative', desktop ? 'mx-auto mt-6 max-w-[420px]' : 'mt-[22px]')}>
        <div className="qg-ribbon relative z-10 mx-[10px] flex h-[76px] items-start justify-between gap-2 px-3.5 pt-[10px]">
          <button
            ref={periodBtnRef}
            type="button"
            onClick={togglePeriodMenu}
            onKeyDown={movePeriodByKey}
            aria-haspopup="listbox"
            aria-expanded={periodOpen}
            aria-controls={periodMenuId}
            aria-label={`Период: ${currentPeriodLabel}. Изменить`}
            className="-ml-1.5 -mt-2 flex min-h-[44px] items-center gap-1.5 rounded-xl px-2 text-[14px] font-bold tracking-[-0.01em] text-[var(--qg-primary)] transition-colors hover:bg-white/[0.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            <CalendarDays className="h-[18px] w-[18px] flex-shrink-0" strokeWidth={2} />
            <span>{currentPeriodLabel}</span>
            {periodOpen
              ? <ChevronUp className="h-[14px] w-[14px] flex-shrink-0" strokeWidth={2.2} />
              : <ChevronDown className="h-[14px] w-[14px] flex-shrink-0" strokeWidth={2.2} />}
          </button>

          <div className={cn(
            'flex whitespace-nowrap font-semibold tracking-[-0.01em] text-[#f6f2fa]',
            formatPlain(displayedTotals?.day).length >= 10 && !hidden
              ? '-mt-1.5 flex-col items-end text-[12px] leading-4'
              : 'items-center gap-2 pt-[2px] text-[14px]',
          )}>
            <span className="text-white/85">Сегодня</span>
            <MoneyAmount rub={displayedTotals?.day ?? null} />
          </div>
        </div>

        {/* Period dropdown floats above both periodStrip and quick panel */}
        {periodOpen && (
          <div
            ref={periodMenuRef}
            id={periodMenuId}
            role="listbox"
            aria-label="Период"
            className="qg-popover absolute left-[14px] top-[46px] z-40 w-[176px] p-1.5 animate-scale-in"
          >
            {PERIODS.map(({ key, label }) => {
              const selected = key === period
              return (
                <button
                  key={key}
                  type="button"
                  role="option"
                  onKeyDown={event => {
                    const options = periodMenuRef.current.querySelectorAll('[role=option]')
                    const i = PERIODS.findIndex(item => item.key === key)
                    const next = {
                      ArrowDown: (i + 1) % options.length,
                      ArrowUp: (i + options.length - 1) % options.length,
                      Home: 0, End: options.length - 1,
                    }[event.key]
                    if (next === undefined) return
                    event.preventDefault()
                    options[next].focus()
                  }}
                  aria-selected={selected}
                  onClick={() => {
                    setPeriod(key)
                    closePeriodMenu(true)
                  }}
                  className={cn(
                    'flex min-h-[42px] w-full items-center justify-between rounded-[14px] px-3 text-[14px] font-semibold transition-colors',
                    selected
                      ? 'bg-white/[0.08] text-[var(--qg-primary)]'
                      : 'text-[var(--qg-secondary)] hover:bg-white/[0.05] hover:text-[var(--qg-primary)]',
                  )}
                >
                  <span>{label}</span>
                  {selected && <Check className="h-4 w-4 text-[var(--qg-accent)]" strokeWidth={2.4} />}
                </button>
              )
            })}
          </div>
        )}

        {/* Quick actions panel overlapping periodStrip by 34px */}
        <div className="qg-quick-panel relative z-20 -mt-[34px] grid min-h-[101px] grid-cols-4 items-start px-1.5 py-[13px]">
          {actions.map(id => quickActions.find(action => action.key === id)).map(({ key, aria, Icon, primary, onClick }) => (
            <button
              key={key}
              type="button"
              onClick={() => { haptic(); onClick?.() }}
              disabled={!onClick}
              aria-label={aria}
              className="group relative z-10 flex min-w-0 flex-col items-center gap-[7px] disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)] rounded-2xl"
            >
              <span
                className={cn(
                  'flex h-[52px] w-[52px] items-center justify-center rounded-full transition-transform duration-150 group-active:scale-90',
                  primary ? 'qg-disc-primary text-white' : 'qg-disc text-[#f1edf3]',
                )}
              >
                <Icon className="h-[24px] w-[24px]" strokeWidth={primary ? 2.3 : 1.9} />
              </span>
              <span
                className={cn(
                  'max-w-full truncate px-0.5 text-[12.5px] max-[359px]:text-[11px] font-semibold leading-tight tracking-[-0.01em]',
                  primary ? 'text-[var(--qg-primary)]' : 'text-[#dad5df]',
                )}
              >
                {ACTIONS[key]}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )

  const paceCard = current.data && (
    <BudgetPaceCard spentRub={current.data.currentmonth} now={now} onSettings={() => onOpenSettings('budget')}
      className={desktop ? '' : 'mx-[19px] mt-5 shrink-0'} />
  )

  if (desktop) {
    return (
      <div className="mx-auto w-full max-w-5xl px-6 pb-16 pt-8">
        <div className="grid grid-cols-3 items-start gap-5">
          <div className="col-span-2 flex min-w-0 flex-col gap-5">
            {heroBlock}
            <section className="qg-glass-card px-5 pb-3 pt-4">
              <RecentHeader onAll={() => onNavigate?.(1)} />
              {pagination.hasMore && (
                <p className="mb-2 text-[12px] text-[var(--qg-quiet)]">Более ранние траты можно загрузить в истории.</p>
              )}
              <RecentList loading={pagination.refreshing} items={recentItems} onEdit={onEdit} onAdd={() => onAdd?.()} />
            </section>
          </div>
          <aside className="flex min-w-0 flex-col gap-5">
            {paceCard}
            <section className="qg-glass-card px-5 pb-3 pt-4">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <h2 className="text-[17px] font-bold tracking-tight text-[var(--qg-primary)]">На этой неделе</h2>
                <MoneyAmount
                  rub={displayedTotals?.week ?? null}
                  className="text-[13px] font-semibold text-[var(--qg-accent)]"
                />
              </div>
              <WeekList items={weekTx} onEdit={onEdit} loading={pagination.refreshing} />
            </section>
            <section className="qg-glass-card p-5">
              <div className="text-[12px] font-semibold text-[var(--qg-quiet)]">Сегодня</div>
              <div className="mt-1 text-[26px] font-bold tracking-tight text-[var(--qg-primary)]">
                <MoneyAmount rub={displayedTotals?.day ?? null} />
              </div>
            </section>
          </aside>
        </div>
      </div>
    )
  }

  return (
    <PullToRefresh onRefresh={onRefresh} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      {heroBlock}

      {paceCard}
      <section className="mt-[24px] px-[19px]">
        <div className="qg-glass-card px-4 pb-2 pt-[14px]">
          <RecentHeader onAll={() => onNavigate?.(1)} />
          <RecentList loading={pagination.refreshing} items={recentItems} onEdit={onEdit} onAdd={() => onAdd?.()} />
        </div>
      </section>

      {/* Scroll clearance above floating BottomNav so the last row is never occluded */}
      <div
        aria-hidden="true"
        className="flex-shrink-0"
        style={{ height: 'var(--dock-clearance)' }}
      />
    </PullToRefresh>
  )
}

/* ─────────────────────────── Currency Option ─────────────────────────── */

const CurrencyOption = forwardRef(function CurrencyOption(
  { symbol, code, name, active, unavailable = false, onClick },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex h-[58px] w-full items-center gap-2.5 rounded-[17px] px-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]',
        active ? 'bg-white/[0.05] border border-white/[0.04]' : 'border border-transparent hover:bg-white/[0.04]',
        unavailable && 'opacity-70',
      )}
    >
      <span
        aria-hidden="true"
        className="flex h-[38px] w-[38px] flex-shrink-0 items-center justify-center rounded-full border border-white/[0.12] bg-white/[0.05] text-[20px] font-bold"
        style={{ color: active ? 'var(--qg-accent)' : 'var(--qg-primary)' }}
      >
        {symbol}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[16px] font-bold leading-tight tracking-[-0.01em] text-[var(--qg-primary)]">
          {code}
        </span>
        <span className="mt-0.5 truncate text-[12px] font-medium text-[var(--qg-secondary)]">
          {name}
        </span>
      </span>
      {active && <Check className="h-[22px] w-[22px] flex-shrink-0 text-[var(--qg-accent)]" strokeWidth={2.2} />}
    </button>
  )
})

/* ─────────────────────────── Recent & Week Lists ─────────────────────────── */

function RecentHeader({ onAll }) {
  return (
    <div className="mb-1.5 flex items-center justify-between gap-2">
      <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[var(--qg-primary)]">Последние операции</h2>
      <button
        type="button"
        onClick={onAll}
        className="flex min-h-[36px] items-center gap-0.5 rounded-full pl-2 pr-0.5 text-[14px] font-semibold tracking-[-0.01em] text-[var(--qg-accent)] transition-opacity hover:opacity-85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
      >
        <span>Все</span>
        <ChevronRight className="h-[15px] w-[15px]" strokeWidth={2.2} />
      </button>
    </div>
  )
}

function RecentList({ items, onEdit, onAdd, loading }) {
  if (loading && !items.length) {
    return <div role="status" className="py-6 text-center text-[13px] text-[var(--qg-quiet)]">Загружаем операции…</div>
  }
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center py-8 text-center animate-fade-in">
        <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/[0.06] text-[var(--qg-accent)]">
          <Receipt className="h-5 w-5" strokeWidth={1.9} />
        </span>
        <p className="text-[15px] font-semibold text-[var(--qg-primary)]">Пока нет трат</p>
        <p className="mt-1 text-[13px] text-[var(--qg-quiet)]">Добавьте первую — она появится здесь</p>
        <button
          type="button"
          onClick={onAdd}
          className="qg-action-btn mt-4 inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold active:scale-95"
        >
          <Plus className="h-4 w-4" strokeWidth={2.4} />
          Добавить
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col">
      {items.map((t, i) => (
        <TxRow
          key={t.id}
          t={t}
          meta={recentMeta(t.ts)}
          divider={i > 0}
          onClick={() => onEdit?.(t)}
        />
      ))}
    </div>
  )
}

function WeekList({ items, onEdit, loading }) {
  if (loading && !items.length) {
    return <p className="py-3 text-center text-xs text-[var(--qg-quiet)]">Загружаем операции…</p>
  }
  if (items.length === 0) {
    return <p className="py-3 text-center text-[12px] text-[var(--qg-quiet)]">На этой неделе трат нет</p>
  }
  return items.map((t, i) => (
    <button
      key={t.id}
      type="button"
      onClick={() => onEdit?.(t)}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-xl px-1 py-2 text-left transition-colors hover:bg-white/[0.05]',
        i > 0 && 'border-t border-white/[0.07]',
      )}
    >
      <CategoryTile title={t.description} size={30} rounded={10} />
      <span className="w-5 flex-shrink-0 text-[11px] font-semibold uppercase text-[var(--qg-quiet)]">
        {WEEKDAYS[t.ts.getDay()]}
      </span>
      <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--qg-primary)]">
        {titleOf(t)}
      </span>
      <MoneyAmount
        rub={t.amount}
        signed
        className="whitespace-nowrap text-[13px] font-semibold text-[var(--qg-primary)]"
      />
    </button>
  ))
}

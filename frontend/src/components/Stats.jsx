import { useChartEntrance } from '../hooks/useChartEntrance'
import { haptic } from '../lib/haptics'
import { useState, useEffect } from 'react'
import { useReport } from '../hooks/useReports'
import { useDisplay } from '../context/DisplayContext'
import { fmtShort, scaledFontSize } from '../utils/format'
import { MONTHS_NOM, MONTHS_GEN, MONTHS_SHORT } from '../utils/months'
import { plural } from '../utils/plural'
import { usePrefersReducedMotion } from '../hooks/useReducedMotion'
import MoneyAmount from './MoneyAmount'
import BudgetPaceCard from './BudgetPaceCard'
import AnimatedTotal from './AnimatedTotal'
import PullToRefresh from './PullToRefresh'
import DayDetail from './DayDetail'
import YearHeatmap from './YearHeatmap'
import MonthlyTrend from './MonthlyTrend'
import ExpenseListDetail from './ExpenseListDetail'
import SectionCard, { SectionTitle } from './SectionCard'
import {
  ChartColumn, Grid3x3, Hash, TrendingUp, Repeat2, CalendarRange,
  Receipt, Wallet, Scale, CalendarX, Flame, CalendarDays, ArrowUpToLine,
  History as HistoryIcon, Sparkles, ChevronLeft as ChevronLeftIcon, ChevronRight as ChevronRightIcon,
} from 'lucide-react'
import { useChartDays } from '../hooks/useChartDays'
import { useSwipeNav } from '../hooks/useSwipeNav'

const MONTHS_FULL = MONTHS_NOM

function getDaysInMonth(month, year) {
  return new Date(year, month, 0).getDate()
}

export default function Stats({ onAddExpense, onEdit, desktop = false, summaryRevision, reports, onRefresh }) {
  const { formatPlain, hidden } = useDisplay()
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear] = useState(now.getFullYear())
  const { data: stats, error, retry: loadStats } = useReport(reports, 'getAnalytics', month, year)
  const loading = !stats && !error
  const [detailDay, setDetailDay] = useState(null)
  const [drill, setDrill] = useState(null)
  const [view, setView] = useState('bars')
  const [chartSel, setChartSel] = useState(null)
  const [chartHover, setChartHover] = useState(null)
  const [yearHover, setYearHover] = useState(null)
  const [yearSel, setYearSel] = useState(null)
  const [trendSel, setTrendSel] = useState(null)
  const [trendHover, setTrendHover] = useState(null)

  useEffect(() => {
    setDetailDay(null)
    setDrill(null)
    setYearHover(null)
    setYearSel(null)
    setChartHover(null)
    setChartSel(null)
    setTrendHover(null)
    setTrendSel(null)
  }, [summaryRevision])

  const isCurrentMonth = month === now.getMonth() + 1 && year === now.getFullYear()

  function clearChartSel() {
    setChartSel(null); setChartHover(null)
    setYearHover(null); setYearSel(null)
    setTrendSel(null); setTrendHover(null)
  }

  function toggleYearSel(cell) {
    haptic()
    setYearSel(p => (p && p.month === cell.month && p.day === cell.day ? null : cell))
  }

  function prevMonth() {
    setDetailDay(null); setDrill(null); clearChartSel()
    if (month === 1) { setMonth(12); setYear(y => y - 1) }
    else setMonth(m => m - 1)
  }

  function nextMonth() {
    if (isCurrentMonth) return
    setDetailDay(null); setDrill(null); clearChartSel()
    if (month === 12) { setMonth(1); setYear(y => y + 1) }
    else setMonth(m => m + 1)
  }

  const swipe = useSwipeNav({ onPrev: prevMonth, onNext: isCurrentMonth ? null : nextMonth })

  function changeView(v) {
    if (v === view) return
    haptic()
    setView(v)
    clearChartSel()
  }

  function goToDate(y, m, d) {
    clearChartSel(); setDrill(null)
    setYear(y); setMonth(m); setDetailDay(d)
  }

  function goToMonth(y, m) {
    clearChartSel(); setDrill(null)
    setYear(y); setMonth(m)
  }

  function toggleSel(day) {
    haptic()
    setChartSel(p => (p === day ? null : day))
  }

  const maxDay = isCurrentMonth ? now.getDate() : getDaysInMonth(month, year)

  const dailyMap = {}
  if (stats?.daily) {
    for (const d of stats.daily) {
      const day = parseInt(d.date.split('-')[2], 10)
      dailyMap[day] = d.amount
    }
  }

  const dailyData = Array.from({ length: maxDay }, (_, i) => ({
    day: i + 1,
    amount: dailyMap[i + 1] ?? 0,
  }))

  const dailyDataFull = Array.from({ length: getDaysInMonth(month, year) }, (_, i) => ({
    day: i + 1,
    amount: dailyMap[i + 1] ?? 0,
  }))

  const maxDayAmount = Math.max(...dailyData.map(d => d.amount), 0)
  const maxAmount = Math.max(maxDayAmount, 1)

  const monthShort = MONTHS_GEN[month - 1]
  const activeDay = chartHover ?? chartSel
  const activeAmount = activeDay ? (dailyMap[activeDay] ?? 0) : 0
  const yearCell = yearHover ?? yearSel
  const selectedYearDay = yearCell && stats?.year_daily.find(row => {
    const [y, m, d] = row.date.split('-').map(Number)
    return y === yearCell.year && m === yearCell.month && d === yearCell.day
  })
  const yearActive = yearCell && stats ? { ...yearCell, amount: selectedYearDay?.amount ?? 0 } : null

  const TREND_N = 6
  const trendBase = new Date(now.getFullYear(), now.getMonth(), 1)
  const trendData = stats ? stats.trend.map(row => ({
    ...row, label: MONTHS_SHORT[row.month - 1],
  })) : Array.from({ length: TREND_N }, (_, i) => {
    const d = new Date(trendBase.getFullYear(), trendBase.getMonth() - (TREND_N - 1 - i), 1)
    return { year: d.getFullYear(), month: d.getMonth() + 1, label: MONTHS_SHORT[d.getMonth()], amount: 0 }
  })
  const trendPartial = TREND_N - 1
  const trendForecast = Math.round(
    (trendData[trendPartial].amount / now.getDate()) * getDaysInMonth(now.getMonth() + 1, now.getFullYear()),
  )
  const fullMonths = trendData.filter((m, i) => i !== trendPartial && m.amount > 0)
  const trendAvg = fullMonths.length
    ? Math.round(fullMonths.reduce((s, m) => s + m.amount, 0) / fullMonths.length)
    : null
  const trendMax = Math.max(...trendData.map(m => m.amount), trendForecast, 1)
  const trendActive = trendHover ?? trendSel
  const trendItem = trendActive != null ? trendData[trendActive] : null
  function toggleTrendSel(i) {
    haptic()
    setTrendSel(p => (p === i ? null : i))
  }

  const delta =
    !hidden && stats && stats.prevmonth > 0
      ? Math.round(((stats.currentmonth - stats.prevmonth) / stats.prevmonth) * 100)
      : null

  const isEmpty = stats && !loading && stats.insights.count === 0

  const total = stats?.currentmonth ?? 0
  const paceCard = isCurrentMonth && stats && (
    <BudgetPaceCard spentRub={total} now={now} className={desktop ? '' : 'mb-4'} />
  )
  const daysInMonth = getDaysInMonth(month, year)
  const avgCalendar = maxDay > 0 ? Math.round(total / maxDay) : 0
  const forecast = isCurrentMonth && maxDay > 0 ? Math.round((total / maxDay) * daysInMonth) : null

  const completedDays = isCurrentMonth ? now.getDate() - 1 : daysInMonth
  const insights = {
    count: stats?.insights.count ?? 0,
    avgCheck: stats?.insights.avg_check ?? 0,
    median: stats?.insights.median ?? 0,
    large: stats?.insights.large ?? null,
    frequent: stats?.insights.frequent ?? [],
    completedDays,
    noSpend: dailyData.slice(0, completedDays).filter(day => day.amount === 0).length,
  }

  const topShare = stats?.currentmonth > 0 && stats.topexp?.length
    ? Math.round((stats.topexp.reduce((sum, e) => sum + e.amount, 0) / stats.currentmonth) * 100)
    : null

  const statCards = stats && (
    <>
      <StatCard
        icon={CalendarDays}
        label="В среднем / день"
        value={avgCalendar}
        sub={<>с тратами: {formatPlain(stats.avgday)}</>}
        subTitle="Среднее по дням, в которые была хотя бы одна трата"
      />
      <StatCard icon={ArrowUpToLine} label="Максимум / день" value={maxDayAmount} />
      <StatCard icon={HistoryIcon} label="Прошлый месяц" value={stats.prevmonth} />
      {forecast !== null ? (
        <StatCard
          icon={Sparkles}
          label="Прогноз"
          value={forecast}
          accent
          sub={`к ${daysInMonth} ${monthShort}`}
          subTitle="При сохранении текущего темпа"
        />
      ) : (
        <StatCard
          icon={Receipt}
          label="Операции"
          value={insights.count}
          isMoney={false}
          sub={<>средний чек {formatPlain(insights.avgCheck)}</>}
        />
      )}
    </>
  )

  const dayDetail = detailDay != null && (
    <DayDetail
      day={detailDay}
      month={month}
      year={year}
      summaryRevision={summaryRevision}
      total={stats ? (stats.daily.find(row => Number(row.date.split('-')[2]) === detailDay)?.amount ?? 0) : null}
      count={stats ? (stats.daily.find(row => Number(row.date.split('-')[2]) === detailDay)?.count ?? 0) : null}
      onEdit={onEdit}
      onAddHere={onAddExpense}
      onClose={() => setDetailDay(null)}
    />
  )

  const monthLabel = `${MONTHS_FULL[month - 1]} ${year}`
  const monthFilter = {
    from: new Date(year, month - 1, 1).toISOString(),
    to: new Date(year, month, 1).toISOString(),
  }
  let drillDetail = null
  if (drill?.kind === 'group') {
    const group = insights.frequent.find(g => g.key === drill.key)
    if (group) drillDetail = (
      <ExpenseListDetail
        title={group.title}
        subtitle={monthLabel}
        filter={{ ...monthFilter, title: group.key }}
        summaryRevision={summaryRevision}
        total={group.sum}
        count={group.count}
        figures={hidden ? [] : [
          { label: 'Раз', value: `×${group.count}` },
          { label: 'В среднем', value: formatPlain(Math.round(group.sum / group.count)) },
          { label: 'От месяца', value: `${total > 0 ? Math.round(group.sum / total * 100) : 0}%` },
        ]}
        note={`В ${group.days} ${plural(group.days, 'день', 'дня', 'дней')}.`}
        strip={hidden ? null : { daysInMonth, today: isCurrentMonth ? now.getDate() : null, daily: group.daily }}
        onEdit={onEdit}
        onClose={() => setDrill(null)}
      />
    )
  } else if (drill?.kind === 'large' && insights.large) {
    const large = insights.large
    drillDetail = (
      <ExpenseListDetail
        title="Крупные траты"
        subtitle={monthLabel}
        filter={{ ...monthFilter, minAmount: large.threshold }}
        summaryRevision={summaryRevision}
        total={large.sum}
        count={large.count}
        shareOf={hidden ? null : total}
        figures={hidden ? [] : [
          { label: 'Доля месяца', value: `${large.share}%` },
          { label: 'Без них', value: formatPlain(total - large.sum) },
        ]}
        note={`Покупки от ${formatPlain(large.threshold)} — втрое больше типичной (${formatPlain(insights.median)}).`}
        onEdit={onEdit}
        onClose={() => setDrill(null)}
      />
    )
  }

  /* ── Desktop ──────────────────────────────────────────────── */
  if (desktop) {
    return (
      <div className="relative flex-1 min-h-0 overflow-y-auto">
        <div className="mx-auto w-full max-w-5xl px-6 pb-12 pt-8">
          <div className="mb-6 flex items-center justify-between animate-fade-in">
            <h1 className="text-[26px] font-bold tracking-tight text-[var(--qg-canvas-ink)]">
              Статистика
            </h1>
            <div className="qg-canvas-control flex border border-white/10 bg-white/[0.05] items-center gap-1 rounded-[16px] p-1">
              <button
                type="button"
                onClick={prevMonth}
                aria-label="Предыдущий месяц"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--qg-canvas-muted)] transition-colors hover:bg-white/[0.08] hover:text-[var(--qg-canvas-ink)]"
              >
                <ChevronLeftIcon className="h-4 w-4" strokeWidth={2.1} />
              </button>
              <span className="min-w-[144px] px-3 text-center text-[13px] font-semibold text-[var(--qg-canvas-ink)]">
                {MONTHS_FULL[month - 1]} {year}
              </span>
              <button
                type="button"
                onClick={nextMonth}
                disabled={isCurrentMonth}
                aria-label="Следующий месяц"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-[var(--qg-canvas-muted)] transition-colors hover:enabled:bg-white/[0.08] hover:enabled:text-[var(--qg-canvas-ink)] disabled:opacity-25"
              >
                <ChevronRightIcon className="h-4 w-4" strokeWidth={2.1} />
              </button>
            </div>
          </div>

          {error && (
            <div
              className="mb-5 rounded-[18px] border border-[var(--danger-border)] px-4 py-3 text-[13px]"
              style={{ background: 'var(--qg-alert-bg, var(--danger-soft))', color: 'var(--danger)' }}
            >
              <p role="alert">{error}</p>
              <button type="button" className="mt-2 rounded px-2 py-1 font-semibold underline" onClick={loadStats}>
                Повторить
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 items-start gap-5 min-[1100px]:grid-cols-3">
            {/* Left rail */}
            <div className="flex min-w-0 flex-col gap-5">
              <div className="qg-stats-card relative overflow-hidden p-6">
                <div className="mb-2 text-[12px] font-semibold text-[var(--qg-secondary)]">
                  Потрачено за месяц
                </div>
                <div
                  className="whitespace-nowrap font-extrabold leading-none tracking-[-0.03em] text-[var(--qg-primary)]"
                  style={{ fontSize: scaledFontSize(stats?.currentmonth ?? 0, 42, 24, 8) + 'px' }}
                >
                  {loading
                    ? <span className="skeleton inline-block h-9 w-44 align-middle" />
                    : stats
                      ? <AnimatedTotal rub={stats.currentmonth} revision={reports.revision} />
                      : <span>—</span>}
                </div>
                {delta !== null && (
                  <div className="mt-3 flex items-center gap-2">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[12px] font-semibold"
                      style={{
                        background: delta > 0 ? 'var(--danger-soft)' : 'var(--success-soft)',
                        color: delta > 0 ? 'var(--danger)' : 'var(--success)',
                      }}
                    >
                      {delta > 0 ? '▲' : '▼'} {Math.abs(delta)}%
                    </span>
                    <span className="text-[12px] text-[var(--qg-secondary)]">к прошлому месяцу</span>
                  </div>
                )}
              </div>

              {paceCard}
              {stats && !loading && (
                <div className="grid grid-cols-2 gap-3.5 animate-fade-in delay-1">
                  {statCards}
                </div>
              )}

              {stats && !loading && !isEmpty && (
                <Panel icon={TrendingUp} title="Самые крупные" className="animate-fade-in delay-2">
                  <div className="px-5 pb-4 pt-1">
                    {(!stats.topexp || stats.topexp.length === 0) && (
                      <p className="pt-3 text-[13px] text-[var(--qg-quiet)]">В этом месяце трат нет</p>
                    )}
                    {stats.topexp?.map((exp, i) => {
                      const pct = stats.currentmonth > 0
                        ? Math.round((exp.amount / stats.currentmonth) * 100)
                        : 0
                      return (
                        <div
                          key={exp.id}
                          className="py-3"
                          style={{ borderTop: i > 0 ? '1px solid var(--qg-divider)' : 'none' }}
                        >
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-white/[0.08] text-[13px] font-bold text-[var(--qg-accent)]">
                                {i + 1}
                              </span>
                              <span className="truncate text-[13px] font-medium text-[var(--qg-primary)]">
                                {exp.title?.trim() ? exp.title : 'Без названия'}
                              </span>
                            </div>
                            <div className="flex flex-shrink-0 items-center gap-2 pl-2">
                              {!hidden && <span className="text-[12px] text-[var(--qg-quiet)]">{pct}%</span>}
                              <span className="whitespace-nowrap text-[14px] font-semibold tracking-[-0.01em] text-[var(--qg-primary)]">
                                <MoneyAmount rub={exp.amount} />
                              </span>
                            </div>
                          </div>
                          {!hidden && <ProgressBar pct={pct} index={i} />}
                        </div>
                      )
                    })}
                  </div>
                </Panel>
              )}
            </div>

            {/* Main charts */}
            <div className="flex min-w-0 flex-col gap-5 min-[1100px]:col-span-2">
              {loading && <DesktopChartSkeleton />}

              {isEmpty && !loading && (
                <Panel>
                  <EmptyState
                    isCurrentMonth={isCurrentMonth}
                    monthName={MONTHS_FULL[month - 1]}
                    onAddExpense={onAddExpense}
                  />
                </Panel>
              )}

              {stats && !loading && (
                <>
                  {!hidden && <>
                  <Panel
                    className="animate-fade-in"
                    icon={view === 'bars' ? ChartColumn : Grid3x3}
                    title={view === 'bars' ? 'Траты по дням' : `Карта трат · ${year}`}
                    action={
                      <div className="flex items-center gap-3">
                        {view === 'bars' ? (
                          activeAmount > 0 ? (
                            <ValuePill
                              onClick={() => setDetailDay(activeDay)}
                              label={`${activeDay} ${monthShort}`}
                              amount={activeAmount}
                              aria={`Траты за ${activeDay} ${monthShort}`}
                            />
                          ) : <Hint>наведите на столбец</Hint>
                        ) : (
                          yearActive ? (
                            <ValuePill
                              onClick={() => goToDate(yearActive.year, yearActive.month, yearActive.day)}
                              label={`${yearActive.day} ${MONTHS_GEN[yearActive.month - 1]}`}
                              amount={yearActive.amount}
                              aria={`Траты за ${yearActive.day} ${MONTHS_GEN[yearActive.month - 1]}`}
                            />
                          ) : <Hint>наведите на день</Hint>
                        )}
                        <div className="flex gap-0.5 rounded-[11px] border border-white/[0.1] bg-white/[0.04] p-0.5">
                          <ViewBtn active={view === 'bars'} onClick={() => changeView('bars')} label="Столбцы по дням">
                            <BarsIcon />
                          </ViewBtn>
                          <ViewBtn active={view === 'year'} onClick={() => changeView('year')} label="Тепловая карта года">
                            <GridIcon />
                          </ViewBtn>
                        </div>
                      </div>
                    }
                  >
                    <div className="px-6 py-5">
                      {view === 'bars' ? (
                        <BarChart
                          data={dailyDataFull}
                          maxAmount={maxAmount}
                          avg={avgCalendar}
                          avgLabel={formatPlain(avgCalendar)}
                          active={activeDay}
                          month={month}
                          onOpen={setDetailDay}
                          onSelect={toggleSel}
                          onHover={setChartHover}
                          plotW={600}
                          barH={200}
                          maxBar={24}
                          maxGap={9}
                          labelSize={13}
                          scrollable={false}
                        />
                      ) : (
                        <YearHeatmap
                          daily={stats.year_daily}
                          year={year}
                          active={yearActive}
                          onSelect={toggleYearSel}
                          onOpen={(m, d) => goToDate(year, m, d)}
                          onHoverDate={setYearHover}
                          cellSize={15}
                        />
                      )}
                    </div>
                  </Panel>

                  <Panel
                    className="animate-fade-in delay-2"
                    icon={CalendarRange}
                    title="Последние 6 месяцев"
                    action={
                      trendItem && trendItem.amount > 0 ? (
                        <ValuePill
                          onClick={() => goToMonth(trendItem.year, trendItem.month)}
                          label={`${trendItem.label} ${trendItem.year}`}
                          amount={trendItem.amount}
                          aria={`Открыть ${trendItem.label} ${trendItem.year}`}
                        />
                      ) : <Hint>наведите на месяц</Hint>
                    }
                  >
                    <div className="px-6 py-5">
                      <MonthlyTrend
                        data={trendData}
                        avg={trendAvg}
                        partialIndex={trendPartial}
                        forecast={trendForecast}
                        max={trendMax}
                        active={trendActive}
                        onSelect={toggleTrendSel}
                        onHover={setTrendHover}
                        trackHeight={132}
                        barMax={56}
                      />
                    </div>
                  </Panel>
                  </>}

                  <div className="grid grid-cols-1 items-start gap-5 min-[1300px]:grid-cols-2">
                    <Panel icon={Hash} title="Месяц в цифрах" className="animate-fade-in delay-3">
                      <MonthNumbers
                        insights={insights}
                        showCount={forecast !== null}
                        formatPlain={formatPlain}
                        desktop
                        onOpenLarge={() => setDrill({ kind: 'large' })}
                      />
                    </Panel>
                    {insights.frequent.length > 0 && (
                      <Panel icon={Repeat2} title="Чаще всего" className="animate-fade-in delay-3">
                        <div className="px-5 pb-3 pt-1">
                          <FrequentList
                            items={insights.frequent}
                            onOpen={g => setDrill({ kind: 'group', key: g.key, title: g.title })}
                          />
                        </div>
                      </Panel>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {dayDetail}
        {drillDetail}
      </div>
    )
  }

  /* ── Mobile (QuietGlass) ─────────────────────────────────── */
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <PullToRefresh onRefresh={onRefresh} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div
          className="px-[19px]"
          style={{
            paddingTop: 'calc(env(safe-area-inset-top) + 14px)',
            paddingBottom: 'var(--dock-clearance)',
          }}
        >
          {/* Header + month navigation */}
          <header {...swipe} style={swipe.style} className="mb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-[22px] font-bold tracking-[-0.02em] text-[var(--qg-canvas-ink)]">
                Статистика
              </h1>
              <div className="flex items-center gap-1 max-[369px]:w-full max-[369px]:justify-between">
                <button
                  type="button"
                  onClick={prevMonth}
                  aria-label="Предыдущий месяц"
                  className="qg-header-btn flex h-9 w-9 items-center justify-center rounded-full transition-transform active:scale-90"
                >
                  <ChevronLeftIcon className="h-4 w-4" strokeWidth={2.1} />
                </button>
                <div className="min-w-[114px] text-center text-[13px] font-semibold text-[var(--qg-canvas-muted)]">
                  {MONTHS_FULL[month - 1]} {year}
                </div>
                <button
                  type="button"
                  onClick={nextMonth}
                  disabled={isCurrentMonth}
                  aria-label="Следующий месяц"
                  className="qg-header-btn flex h-9 w-9 items-center justify-center rounded-full transition-transform active:enabled:scale-90 disabled:opacity-25"
                >
                  <ChevronRightIcon className="h-4 w-4" strokeWidth={2.1} />
                </button>
              </div>
            </div>

            {/* Hero summary card */}
            <div className="qg-stats-card mt-4 p-5">
              <div className="mb-1.5 text-[13px] font-medium text-[var(--qg-secondary)]">
                Потрачено за месяц
              </div>
              <div
                className="whitespace-nowrap font-extrabold leading-tight tracking-[-0.03em] text-[var(--qg-primary)]"
                style={{ fontSize: scaledFontSize(stats?.currentmonth ?? 0, 38, 22, 7) + 'px' }}
              >
                {loading
                  ? <span className="skeleton inline-block h-9 w-40 align-middle" />
                  : stats
                    ? <AnimatedTotal rub={stats.currentmonth} revision={reports.revision} />
                    : <span>—</span>}
              </div>
              {delta !== null && (
                <div className="mt-2.5 flex items-center gap-2">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[12px] font-semibold"
                    style={{
                      background: delta > 0 ? 'var(--danger-soft)' : 'var(--success-soft)',
                      color: delta > 0 ? 'var(--danger)' : 'var(--success)',
                    }}
                  >
                    {delta > 0 ? '▲' : '▼'} {Math.abs(delta)}%
                  </span>
                  <span className="text-[12px] text-[var(--qg-secondary)]">к прошлому месяцу</span>
                </div>
              )}
            </div>
          </header>

          {paceCard}
          {loading && <StatsSkeleton />}

          {error && (
            <div
              className="mb-4 rounded-[18px] border border-[var(--danger-border)] px-4 py-3 text-[13px]"
              style={{ background: 'var(--qg-alert-bg, var(--danger-soft))', color: 'var(--danger)' }}
            >
              <p role="alert">{error}</p>
              <button type="button" className="mt-2 rounded px-2 py-1 font-semibold underline" onClick={loadStats}>
                Повторить
              </button>
            </div>
          )}

          {isEmpty && (
            <div className="qg-glass-card">
              <EmptyState
                isCurrentMonth={isCurrentMonth}
                monthName={MONTHS_FULL[month - 1]}
                onAddExpense={onAddExpense}
              />
            </div>
          )}

          {stats && !loading && (
            <div className="flex flex-col gap-3.5">
              {/* Daily bars / yearly heatmap */}
              {!hidden && <SectionCard
                icon={view === 'bars' ? ChartColumn : Grid3x3}
                title={view === 'bars' ? 'Траты по дням' : 'Карта трат'}
                meta={view === 'year' ? String(year) : null}
                action={
                  <div className="flex gap-0.5 rounded-[11px] border border-white/[0.1] bg-white/[0.04] p-0.5">
                    <ViewBtn active={view === 'bars'} onClick={() => changeView('bars')} label="Столбцы по дням">
                      <BarsIcon />
                    </ViewBtn>
                    <ViewBtn active={view === 'year'} onClick={() => changeView('year')} label="Тепловая карта года">
                      <GridIcon />
                    </ViewBtn>
                  </div>
                }
              >
                {view === 'bars' ? (
                  <>
                    <div className="mb-3 flex min-h-[24px] justify-end">
                      {activeAmount > 0 ? (
                        <ValuePill
                          onClick={() => setDetailDay(activeDay)}
                          label={`${activeDay} ${monthShort}`}
                          amount={activeAmount}
                          aria={`Траты за ${activeDay} ${monthShort}`}
                        />
                      ) : (
                        <Hint>нажмите на столбец</Hint>
                      )}
                    </div>
                    <BarChart
                      data={dailyData}
                      maxAmount={maxAmount}
                      avg={avgCalendar}
                      avgLabel={formatPlain(avgCalendar)}
                      active={activeDay}
                      month={month}
                      onOpen={setDetailDay}
                      onSelect={toggleSel}
                      onHover={setChartHover}
                    />
                  </>
                ) : (
                  <>
                    <div className="mb-3 flex min-h-[24px] justify-end">
                      {yearActive ? (
                        <ValuePill
                          onClick={() => goToDate(yearActive.year, yearActive.month, yearActive.day)}
                          label={`${yearActive.day} ${MONTHS_GEN[yearActive.month - 1]}`}
                          amount={yearActive.amount}
                          aria={`Траты за ${yearActive.day} ${MONTHS_GEN[yearActive.month - 1]}`}
                        />
                      ) : (
                        <Hint>нажмите на день</Hint>
                      )}
                    </div>
                    <YearHeatmap
                      daily={stats.year_daily}
                      year={year}
                      active={yearActive}
                      onSelect={toggleYearSel}
                      onOpen={(m, d) => goToDate(year, m, d)}
                      onHoverDate={setYearHover}
                    />
                  </>
                )}
              </SectionCard>}

              {/* 2×2 Stat cards */}
              <div className="grid grid-cols-2 gap-3">
                {statCards}
              </div>

              <SectionCard icon={Hash} title="Месяц в цифрах" bodyClassName="px-4 pb-2">
                <MonthNumbers
                  insights={insights}
                  showCount={forecast !== null}
                  formatPlain={formatPlain}
                  onOpenLarge={() => setDrill({ kind: 'large' })}
                />
              </SectionCard>

              {/* Top expenses */}
              <SectionCard
                icon={TrendingUp}
                title="Самые крупные"
                meta={topShare != null && !hidden ? `${topShare}% месяца` : null}
                bodyClassName="px-4 pb-2"
              >
                {(!stats.topexp || stats.topexp.length === 0) && (
                  <p className="pt-1 text-[13px] text-[var(--qg-quiet)]">В этом месяце трат нет</p>
                )}
                {stats.topexp?.map((exp, i) => {
                  const pct = stats.currentmonth > 0
                    ? Math.round((exp.amount / stats.currentmonth) * 100)
                    : 0
                  return (
                    <div
                      key={exp.id}
                      className="py-3"
                      style={{ borderTop: i > 0 ? '1px solid var(--qg-divider)' : 'none' }}
                    >
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg bg-white/[0.08] text-[13px] font-bold text-[var(--qg-accent)]">
                            {i + 1}
                          </span>
                          <span className="truncate text-[14px] font-semibold text-[var(--qg-primary)]">
                            {exp.title?.trim() ? exp.title : 'Без названия'}
                          </span>
                        </div>
                        <div className="flex flex-shrink-0 items-center gap-2 pl-2">
                          {!hidden && <span className="text-[12px] text-[var(--qg-quiet)]">{pct}%</span>}
                          <span className="whitespace-nowrap text-[15px] font-semibold tracking-[-0.01em] text-[var(--qg-primary)]">
                            <MoneyAmount rub={exp.amount} />
                          </span>
                        </div>
                      </div>
                      {!hidden && <ProgressBar pct={pct} index={i} />}
                    </div>
                  )
                })}
              </SectionCard>

              {insights.frequent.length > 0 && (
                <SectionCard icon={Repeat2} title="Чаще всего" bodyClassName="px-4 pb-2">
                  <FrequentList
                    items={insights.frequent}
                    onOpen={g => setDrill({ kind: 'group', key: g.key, title: g.title })}
                  />
                </SectionCard>
              )}

              {!hidden && <SectionCard
                icon={CalendarRange}
                title="Последние 6 месяцев"
              >
                <div className="mb-3 flex min-h-7 items-center justify-end">
                  {trendItem && trendItem.amount > 0 ? (
                    <ValuePill
                      onClick={() => goToMonth(trendItem.year, trendItem.month)}
                      label={trendItem.label}
                      amount={trendItem.amount}
                      aria={`Открыть ${trendItem.label} ${trendItem.year}`}
                    />
                  ) : (
                    <Hint>нажмите на месяц</Hint>
                  )}
                </div>
                <MonthlyTrend
                  data={trendData}
                  avg={trendAvg}
                  partialIndex={trendPartial}
                  forecast={trendForecast}
                  max={trendMax}
                  active={trendActive}
                  onSelect={toggleTrendSel}
                  onHover={setTrendHover}
                />
              </SectionCard>}
            </div>
          )}
        </div>
      </PullToRefresh>

      {dayDetail}
      {drillDetail}
    </div>
  )
}

/* ────────────────────────── building blocks ────────────────────────── */

function Panel({ icon, title, action, className = '', children }) {
  return (
    <section className={`qg-glass-card ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-4 px-5 pb-1 pt-5">
          <SectionTitle icon={icon} title={title} />
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

function ViewBtn({ active, onClick, label, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className="flex h-9 w-9 items-center justify-center rounded-[8px] transition-colors active:scale-95"
      style={{
        background: active ? 'var(--accent-soft)' : 'transparent',
        color: active ? 'var(--qg-accent)' : 'var(--qg-quiet)',
      }}
    >
      {children}
    </button>
  )
}

function ValuePill({ onClick, label, amount, aria }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={aria}
      className="flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-[12px] transition-colors active:scale-95"
      style={{ background: 'var(--accent-soft)', color: 'var(--qg-accent)' }}
    >
      <span>{label} · </span>
      <span className="font-semibold">
        <MoneyAmount rub={amount} />
      </span>
      <ChevronRightIcon className="h-3.5 w-3.5" strokeWidth={2.5} />
    </button>
  )
}

function Hint({ children }) {
  return <span className="text-[12px] font-medium text-[var(--qg-quiet)]">{children}</span>
}

function DesktopChartSkeleton() {
  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="skeleton rounded-[23px]" style={{ height: 300 }} />
      <div className="skeleton rounded-[23px]" style={{ height: 220 }} />
    </div>
  )
}

function StatsSkeleton() {
  return (
    <div className="flex flex-col gap-3.5 animate-fade-in">
      <div className="qg-glass-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="skeleton h-3.5 w-28" />
          <div className="skeleton h-3.5 w-16" />
        </div>
        <div className="skeleton h-[96px] w-full" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {[0, 1, 2, 3].map(i => (
          <div key={i} className="qg-glass-card p-4">
            <div className="skeleton mb-3 h-3 w-20" />
            <div className="skeleton h-5 w-24" />
          </div>
        ))}
      </div>
    </div>
  )
}

function EmptyState({ isCurrentMonth, monthName, onAddExpense }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-8 py-14 text-center animate-fade-in">
      <div
        className="mb-5 flex h-14 w-14 items-center justify-center rounded-full"
        style={{ background: 'var(--accent-soft)' }}
      >
        <ChartColumn className="h-6 w-6 text-[var(--qg-accent)]" strokeWidth={1.8} />
      </div>

      <h3 className="mb-2 text-[16px] font-semibold text-[var(--qg-primary)]">
        {isCurrentMonth ? 'Пока нет трат' : `За ${monthName.toLowerCase()} трат нет`}
      </h3>
      <p className="max-w-[240px] text-[13px] leading-relaxed text-[var(--qg-secondary)]">
        {isCurrentMonth
          ? 'Добавьте первую трату — здесь появится разбивка расходов.'
          : 'В этом месяце ничего не записано.'}
      </p>

      {isCurrentMonth && onAddExpense && (
        <button
          type="button"
          onClick={() => onAddExpense()}
          className="qg-action-btn mt-6 h-11 rounded-full px-5 text-[14px] font-semibold transition-transform active:scale-95"
        >
          Добавить расход
        </button>
      )}
    </div>
  )
}

function BarChart({
  data, maxAmount, active, month, onSelect, onHover, onOpen, avg = 0, avgLabel = '',
  plotW = 280, barH = 94, maxBar = 12, maxGap = 3, labelSize = 12, scrollable = true,
}) {
  const chart = useChartEntrance()
  const { formatPlain } = useDisplay()
  const BAR_H = barH
  const slot = Math.floor(plotW / Math.max(data.length, 1))
  const barWidth = Math.max(4, Math.min(maxBar, slot - 2))
  const gap = Math.max(1, Math.min(maxGap, slot - barWidth))
  const totalW = data.length * (barWidth + gap) - gap
  const svgW = Math.max(totalW, plotW)
  const gradDormantId = 'qg-bar-dormant'
  const gradActiveId = 'qg-bar-active'
  const dayProps = useChartDays(data.filter(d => d.amount > 0).map(d => d.day), (_, day) => onOpen(day))

  const showAvg = avg > 0 && avg <= maxAmount

  return (
    <div>
      <div ref={chart} style={{ overflowX: scrollable ? 'auto' : 'visible' }}>
        <svg
          viewBox={`0 0 ${svgW} ${BAR_H + labelSize * 2.25}`}
          width="100%"
          style={{ display: 'block', minWidth: scrollable ? Math.min(totalW, plotW) : 0, overflow: 'visible' }}
          role="group"
          aria-label={`Траты по дням, максимум ${formatPlain(maxAmount)}. Стрелки выбирают день, Enter открывает операции.`}
        >
          <defs>
            <linearGradient id={gradDormantId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--qg-barMid)" stopOpacity="0.96" />
              <stop offset="100%" stopColor="var(--qg-barEnd)" stopOpacity="0.68" />
            </linearGradient>
            <linearGradient id={gradActiveId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--qg-barLight)" />
              <stop offset="55%" stopColor="var(--qg-barMid)" />
              <stop offset="100%" stopColor="var(--qg-barEnd)" />
            </linearGradient>
          </defs>

          {/* Baseline */}
          <line
            x1={0} y1={BAR_H} x2={svgW} y2={BAR_H}
            stroke="rgba(255,255,255,0.1)" strokeWidth="0.6"
          />

          {data.map((d, i) => {
            const fullBarH = d.amount > 0 ? Math.max(4, (d.amount / maxAmount) * BAR_H) : 2
            const x = i * (barWidth + gap)
            const isActive = d.day === active
            const nearSelection = active && Math.abs(d.day - active) * (barWidth + gap) < labelSize * 1.65
            const hasData = d.amount > 0
            const delay = i * 7

            return (
              <g
                key={`${month}-${d.day}`}
                {...(hasData && dayProps(d.day, month, d.day, d.amount))}
                onMouseEnter={() => hasData && onHover?.(d.day)}
                onMouseLeave={() => onHover?.(null)}
                onClick={() => hasData && onSelect?.(d.day)}
                style={{ cursor: hasData ? 'pointer' : 'default' }}
              >
                <rect x={x} y={0} width={barWidth + gap} height={BAR_H} fill="transparent" />

                <g transform={`translate(${x}, ${BAR_H})`}>
                  <rect
                    x={0}
                    y={-fullBarH}
                    width={barWidth}
                    height={fullBarH}
                    rx={Math.min(3, barWidth / 2)}
                    fill={!hasData ? 'rgba(255,255,255,0.07)' : isActive ? `url(#${gradActiveId})` : `url(#${gradDormantId})`}
                    className={hasData ? 'qg-bar' : undefined}
                    style={{ transformOrigin: '0px 0px', '--delay': `${delay}ms` }}
                  />
                </g>

                {(isActive || (!nearSelection && (d.day === 1 || d.day % 5 === 0))) && (
                  <text
                    x={Math.min(svgW - labelSize * 0.65, Math.max(labelSize / 2, x + barWidth / 2))}
                    y={BAR_H + labelSize * 1.75}
                    textAnchor="middle"
                    fontSize={labelSize}
                    fontWeight={isActive ? 700 : 600}
                    fill={isActive ? 'var(--qg-accent)' : 'var(--qg-quiet)'}
                  >
                    {d.day}
                  </text>
                )}
              </g>
            )
          })}

          {showAvg && (
            <line
              x1={0}
              y1={BAR_H - (avg / maxAmount) * BAR_H}
              x2={svgW}
              y2={BAR_H - (avg / maxAmount) * BAR_H}
              stroke="rgba(255,255,255,0.52)"
              strokeWidth={1}
              strokeDasharray="5 4"
              pointerEvents="none"
            />
          )}
        </svg>
      </div>

      {/* Placed below the SVG track so the label never overlaps tall rightmost bars */}
      {showAvg && (
        <div className="mt-2 flex items-center gap-1.5 text-[12px] text-[var(--qg-quiet)]">
          <span className="w-3 border-t border-dashed border-white/35" />
          <span>среднее · {avgLabel}</span>
        </div>
      )}
    </div>
  )
}

function StatCard({ icon: Icon, label, value, isMoney = true, sub, subTitle, accent = false }) {
  return (
    <div className={`flex min-w-0 flex-col p-4 max-[359px]:p-3 ${accent ? 'qg-ribbon' : 'qg-glass-card'}`}>
      <div className={`mb-2 flex items-start gap-1.5 text-[12px] font-semibold leading-tight ${accent ? 'text-white' : 'text-[var(--qg-secondary)]'}`}>
        {Icon && <Icon className={`mt-px h-3.5 w-3.5 flex-shrink-0 ${accent ? 'text-white' : 'text-[var(--qg-accent)]'}`} strokeWidth={2.2} />}
        <span>{label}</span>
      </div>
      <div
        className="whitespace-nowrap font-bold tracking-tight text-[var(--qg-primary)]"
        style={{ fontSize: scaledFontSize(value, 22, 15, 6) + 'px', lineHeight: 1.15 }}
      >
        {isMoney ? <MoneyAmount rub={value} /> : fmtShort(value)}
      </div>
      {sub && (
        <div
          className={`mt-2 text-[12px] leading-snug ${accent ? 'text-white/95' : 'text-[var(--qg-quiet)]'}`}
          title={subTitle}
        >
          {sub}
        </div>
      )}
    </div>
  )
}

function MonthNumbers({ insights, showCount, formatPlain, onOpenLarge, desktop = false }) {
  const { hidden } = useDisplay()
  const { count, avgCheck, median, noSpend, completedDays, large } = insights
  const rows = [
    showCount && { icon: Receipt, label: 'Операции', value: count },
    { icon: Wallet, label: 'Средний чек', value: formatPlain(avgCheck) },
    { icon: Scale, label: 'Типичная покупка', value: formatPlain(median), hint: 'медиана: половина дешевле, половина дороже' },
    completedDays > 0 && {
      icon: CalendarX,
      label: 'Дни без трат',
      value: <>{noSpend}<span className="text-[var(--qg-quiet)]"> / {completedDays}</span></>,
    },
    large && {
      icon: Flame,
      label: 'Крупные траты',
      hint: `от ${formatPlain(large.threshold)} · втрое больше типичной`,
      onClick: large.count > 0 ? onOpenLarge : null,
      value: large.count > 0
        ? <>{large.count}{!hidden && <span className="text-[12px] font-normal text-[var(--qg-quiet)]"> · {large.share}% от всех</span>}</>
        : '—',
    },
  ].filter(Boolean)

  return (
    <div className={desktop ? 'px-5 py-1' : ''}>
      {rows.map((r, i) => {
        const Row = r.onClick ? 'button' : 'div'
        return (
          <Row
            key={r.label}
            {...(r.onClick ? { type: 'button', onClick: r.onClick, 'aria-label': `Показать: ${r.label.toLowerCase()}` } : {})}
            className={`flex w-full items-center justify-between gap-3 py-2.5 text-left ${r.onClick ? '-mx-2 rounded-xl px-2 transition-colors hover:bg-white/[0.04] active:scale-[0.99]' : ''}`}
            style={{
              borderTop: i > 0 ? '1px solid var(--qg-divider)' : 'none',
              width: r.onClick ? 'calc(100% + 16px)' : undefined,
            }}
          >
            <div className="flex min-w-0 items-start gap-2.5">
              {r.icon && <r.icon className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--qg-quiet)]" strokeWidth={2} />}
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-[var(--qg-primary)]">{r.label}</div>
                {r.hint && (
                  <div className="mt-0.5 text-[12px] text-[var(--qg-quiet)]">{r.hint}</div>
                )}
              </div>
            </div>
            <div className="flex flex-shrink-0 items-center gap-1.5">
              <div className="whitespace-nowrap text-[14px] font-semibold tracking-[-0.01em] text-[var(--qg-primary)]">
                {r.value}
              </div>
              {r.onClick && <ChevronRightIcon className="h-3.5 w-3.5 text-[var(--qg-quiet)]" strokeWidth={2.2} />}
            </div>
          </Row>
        )
      })}
    </div>
  )
}

function FrequentList({ items, onOpen }) {
  return items.map((g, i) => (
    <button
      key={g.key}
      type="button"
      onClick={() => onOpen?.(g)}
      aria-label={`Все траты «${g.title}»`}
      className="-mx-2 flex items-center justify-between gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-white/[0.04] active:scale-[0.99]"
      style={{ width: 'calc(100% + 16px)', borderTop: i > 0 ? '1px solid var(--qg-divider)' : 'none' }}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-6 min-w-[32px] flex-shrink-0 items-center justify-center rounded-full bg-white/[0.08] px-2 text-[12px] font-bold text-[var(--qg-accent)]">
          ×{g.count}
        </span>
        <span className="truncate text-[14px] font-semibold text-[var(--qg-primary)]">{g.title}</span>
      </div>
      <div className="flex flex-shrink-0 items-center gap-1.5">
        <span className="whitespace-nowrap text-[14px] font-semibold tracking-[-0.01em] text-[var(--qg-primary)]">
          <MoneyAmount rub={g.sum} />
        </span>
        <ChevronRightIcon className="h-3.5 w-3.5 text-[var(--qg-quiet)]" strokeWidth={2.2} />
      </div>
    </button>
  ))
}

function ProgressBar({ pct, index }) {
  const reduced = usePrefersReducedMotion()
  const [fill, setFill] = useState(reduced ? pct : 0)

  useEffect(() => {
    if (reduced) { setFill(pct); return }
    const id = setTimeout(() => setFill(pct), 60 + index * 80)
    return () => clearTimeout(id)
  }, [pct, index, reduced])

  const scale = Math.max(0, Math.min(100, fill)) / 100

  return (
    <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/[0.08]">
      <div
        className="h-full w-full origin-left rounded-full"
        style={{
          transform: `scaleX(${scale})`,
          background: 'linear-gradient(90deg, var(--qg-barMid) 0%, var(--qg-barLight) 100%)',
          transition: reduced ? 'none' : 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      />
    </div>
  )
}

function GridIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  )
}

function BarsIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
      <rect x="4" y="12" width="4" height="8" rx="1" />
      <rect x="10" y="6" width="4" height="14" rx="1" />
      <rect x="16" y="14" width="4" height="6" rx="1" />
    </svg>
  )
}

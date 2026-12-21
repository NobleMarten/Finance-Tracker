import { useState, useEffect, useCallback, useRef } from 'react'
import { api } from '../api/api'
import { fmtShort, scaledFontSize } from '../utils/format'
import { MONTHS_NOM, MONTHS_GEN, MONTHS_SHORT } from '../utils/months'
import { plural } from '../utils/plural'
import { usePrefersReducedMotion } from '../hooks/useReducedMotion'
import CountUp from './CountUp'
import PullToRefresh from './PullToRefresh'
import DayDetail from './DayDetail'
import YearHeatmap from './YearHeatmap'
import MonthlyTrend from './MonthlyTrend'
import ExpenseListDetail from './ExpenseListDetail'
import SectionCard, { SectionTitle } from './SectionCard'
import {
  ChartColumn, Grid3x3, Hash, TrendingUp, Repeat2, CalendarRange,
  Receipt, Wallet, Scale, CalendarX, Flame, CalendarDays, ArrowUpToLine, History as HistoryIcon, Sparkles,
} from 'lucide-react'
import { useChartDays } from '../hooks/useChartDays'
import { useSwipeNav } from '../hooks/useSwipeNav'

const MONTHS_FULL = MONTHS_NOM

function getDaysInMonth(month, year) {
  return new Date(year, month, 0).getDate()
}

export default function Stats({ onAddExpense, onEdit, desktop = false, summaryRevision }) {
  const now = new Date()
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [year, setYear] = useState(now.getFullYear())
  const [response, setResponse] = useState(null)
  const request = useRef(null)
  const statsKey = `${month}:${year}:${summaryRevision}`
  const currentResponse = response?.key === statsKey ? response : null
  const stats = currentResponse?.data ?? null
  const loading = !currentResponse || currentResponse.loading
  const error = currentResponse?.error
  const [detailDay, setDetailDay] = useState(null) // drill-down: selected day number
  const [drill, setDrill] = useState(null) // drill-down: { kind: 'group', key } | { kind: 'large' }
  const [view, setView] = useState('bars') // 'bars' (default) | 'year' (contribution grid)
  const [chartSel, setChartSel] = useState(null) // pinned day number (bars)
  const [chartHover, setChartHover] = useState(null) // hovered day number (bars)
  const [yearHover, setYearHover] = useState(null) // hovered cell in year grid: { year, month, day, amount }
  const [yearSel, setYearSel] = useState(null) // tap-pinned cell in year grid (touch)
  const [trendSel, setTrendSel] = useState(null) // pinned month index in the trend
  const [trendHover, setTrendHover] = useState(null) // hovered month index in the trend

  const loadStats = useCallback(async () => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setResponse({ key: statsKey, data: null, loading: true, error: null })
    try {
      const data = await api.getAnalytics(month, year, { signal: controller.signal })
      if (!data?.insights || !Array.isArray(data.year_daily) || !Array.isArray(data.trend) || data.trend.length !== 6) {
        throw new Error('Сервер вернул неполную статистику')
      }
      if (!controller.signal.aborted) setResponse({ key: statsKey, data, loading: false, error: null })
    } catch (error) {
      if (!controller.signal.aborted) setResponse({ key: statsKey, data: null, loading: false, error: error.message })
    }
  }, [month, year, statsKey])

  useEffect(() => {
    loadStats()
    return () => request.current?.abort()
  }, [loadStats])

  // A mutation refreshes aggregates and closes details based on the old snapshot.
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

  const toggleYearSel = (cell) =>
    setYearSel(p => (p && p.month === cell.month && p.day === cell.day ? null : cell))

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

  function changeView(v) { setView(v); clearChartSel() }

  // Jump from the year strip to a specific date's day detail.
  function goToDate(y, m, d) {
    clearChartSel(); setDrill(null)
    setYear(y); setMonth(m); setDetailDay(d)
  }

  // Jump from the monthly trend to a whole month.
  function goToMonth(y, m) {
    clearChartSel(); setDrill(null)
    setYear(y); setMonth(m)
  }

  const toggleSel = (day) => setChartSel(p => (p === day ? null : day))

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

  // The wide chart is laid out over the whole month, not just the elapsed part:
  // at full width a half-drawn axis reads as a bug, whereas the flat stubs for
  // days still to come read as exactly what they are.
  const dailyDataFull = Array.from({ length: getDaysInMonth(month, year) }, (_, i) => ({
    day: i + 1,
    amount: dailyMap[i + 1] ?? 0,
  }))

  const maxDayAmount = Math.max(...dailyData.map(d => d.amount), 0)
  const maxAmount = Math.max(maxDayAmount, 1)

  const monthShort = MONTHS_GEN[month - 1]
  const activeDay = chartHover ?? chartSel // hover wins over the pinned day
  const activeAmount = activeDay ? (dailyMap[activeDay] ?? 0) : 0
  const yearCell = yearHover ?? yearSel // hover wins over the pinned day
  const selectedYearDay = yearCell && stats?.year_daily.find(row => {
    const [y, m, d] = row.date.split('-').map(Number)
    return y === yearCell.year && m === yearCell.month && d === yearCell.day
  })
  const yearActive = yearCell && stats ? { ...yearCell, amount: selectedYearDay?.amount ?? 0 } : null

  // Monthly trend uses complete server aggregates; zero months are filled for display.
  const TREND_N = 6
  const trendBase = new Date(now.getFullYear(), now.getMonth(), 1)
  const trendData = stats ? stats.trend.map(row => ({
    ...row, label: MONTHS_SHORT[row.month - 1],
  })) : Array.from({ length: TREND_N }, (_, i) => {
    const d = new Date(trendBase.getFullYear(), trendBase.getMonth() - (TREND_N - 1 - i), 1)
    return { year: d.getFullYear(), month: d.getMonth() + 1, label: MONTHS_SHORT[d.getMonth()], amount: 0 }
  })
  // The last trend bar is always the month in progress: project it, and keep it
  // out of the average so a half-month doesn't drag the reference line down.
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
  const toggleTrendSel = (i) => setTrendSel(p => (p === i ? null : i))

  const delta =
    stats && stats.prevmonth > 0
      ? Math.round(((stats.currentmonth - stats.prevmonth) / stats.prevmonth) * 100)
      : null

  const isEmpty = stats && !loading && stats.insights.count === 0

  // Two honest averages: per calendar day (what the forecast extrapolates) and
  // per spending day (what the backend's `avgday` is).
  const total = stats?.currentmonth ?? 0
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

  // Share of the month taken by the top-3 expenses — the «Самые крупные» meta line.
  const topShare = stats?.currentmonth > 0 && stats.topexp?.length
    ? Math.round((stats.topexp.reduce((sum, e) => sum + e.amount, 0) / stats.currentmonth) * 100)
    : null

  const statCards = stats && (
    <>
      <StatCard
        icon={CalendarDays}
        label="В среднем / день"
        value={avgCalendar}
        sub={<>с тратами: {fmtShort(stats.avgday)} ₽</>}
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
          unit=""
          sub={<>средний чек {fmtShort(insights.avgCheck)} ₽</>}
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
      desktop={desktop}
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
        figures={[
          { label: 'Раз', value: `×${group.count}` },
          { label: 'В среднем', value: `${fmtShort(Math.round(group.sum / group.count))} ₽` },
          { label: 'От месяца', value: `${total > 0 ? Math.round(group.sum / total * 100) : 0}%` },
        ]}
        note={`В ${group.days} ${plural(group.days, 'день', 'дня', 'дней')}.`}
        strip={{ daysInMonth, today: isCurrentMonth ? now.getDate() : null, daily: group.daily }}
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
        shareOf={total}
        figures={[
          { label: 'Доля месяца', value: `${large.share}%` },
          { label: 'Без них', value: `${fmtShort(total - large.sum)} ₽` },
        ]}
        note={`Покупки от ${fmtShort(large.threshold)} ₽ — втрое больше типичной (${fmtShort(insights.median)} ₽).`}
        onEdit={onEdit}
        onClose={() => setDrill(null)}
      />
    )
  }

  /* ── Desktop ──────────────────────────────────────────────── */
  if (desktop) {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto relative">
        <div className="mx-auto w-full max-w-5xl px-6 pt-8 pb-12">
          {/* Header — month navigation lives here rather than inside the hero,
              since it now steers three panels at once. */}
          <div className="flex items-center justify-between mb-6 animate-fade-in">
            <h1 className="text-[26px] font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              Статистика
            </h1>
            <div
              className="flex items-center gap-1 p-1"
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                boxShadow: 'var(--shadow-surface)',
              }}
            >
              <button onClick={prevMonth} aria-label="Предыдущий месяц"
                className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors hover:bg-[var(--bg-elevated)]">
                <ChevronLeft />
              </button>
              <span
                className="text-[13px] font-medium px-3 min-w-[140px] text-center"
                style={{ color: 'var(--text-primary)' }}
              >
                {MONTHS_FULL[month - 1]} {year}
              </span>
              <button onClick={nextMonth} disabled={isCurrentMonth} aria-label="Следующий месяц"
                className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors disabled:opacity-20 hover:enabled:bg-[var(--bg-elevated)]">
                <ChevronRight />
              </button>
            </div>
          </div>

          {error && (
            <div className="mb-5 px-4 py-3 rounded-xl text-[13px]"
              style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
              <p role="alert">{error}</p>
              <button type="button" className="mt-2 rounded px-2 py-1 font-semibold underline" onClick={loadStats}>Повторить</button>
            </div>
          )}

          <div className="grid grid-cols-1 min-[1100px]:grid-cols-3 gap-5 items-start">
            {/* ── Left rail: the figures ── */}
            <div className="flex flex-col gap-5 min-w-0">
              <div
                className="hero relative overflow-hidden animate-fade-in"
                style={{
                  background: 'var(--hero-bg)',
                  border: '1px solid var(--hero-border)',
                  borderRadius: 'var(--radius-lg)',
                  boxShadow: 'var(--hero-shadow)',
                }}
              >
                <div className="relative px-6 py-6">
                  <div className="text-[12px] font-semibold mb-2"
                    style={{ color: 'var(--text-tertiary)' }}>
                    Потрачено за месяц
                  </div>
                  <div
                    className="font-medium whitespace-nowrap leading-none"
                    style={{
                      fontSize: scaledFontSize(stats?.currentmonth ?? 0, 42, 24, 8) + 'px',
                      letterSpacing: '-0.03em', color: 'var(--text-primary)', fontWeight: 600,
                    }}
                  >
                    {loading
                      ? <span className="skeleton inline-block align-middle h-9 w-44" />
                      : stats ? <><CountUp key={statsKey} value={stats.currentmonth} format={fmtShort} /> ₽</> : <span>— ₽</span>}
                  </div>
                  {delta !== null && (
                    <div className="flex items-center gap-2 mt-3">
                      <span
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                        style={{
                          background: delta > 0 ? 'var(--danger-soft)' : 'var(--success-soft)',
                          color: delta > 0 ? 'var(--danger)' : 'var(--success)',
                        }}
                      >
                        {delta > 0 ? '▲' : '▼'} {Math.abs(delta)}%
                      </span>
                      <span className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>
                        к прошлому месяцу
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {stats && !loading && (
                <div className="grid grid-cols-2 gap-4 animate-fade-in delay-1">
                  {statCards}
                </div>
              )}


              {stats && !loading && !isEmpty && (
                <Panel icon={TrendingUp} title="Самые крупные" className="animate-fade-in delay-2">
                  <div className="px-6 pb-4 pt-1">
                    {(!stats.topexp || stats.topexp.length === 0) && (
                      <p className="text-[13px] pt-3" style={{ color: 'var(--text-tertiary)' }}>
                        В этом месяце трат нет
                      </p>
                    )}
                    {stats.topexp?.map((exp, i) => {
                      const pct = stats.currentmonth > 0
                        ? Math.round((exp.amount / stats.currentmonth) * 100)
                        : 0
                      return (
                        <div key={exp.id} className="py-3"
                          style={{ borderTop: i > 0 ? '1px solid var(--border-muted)' : 'none' }}>
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className="text-[13px] font-bold w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                                style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                              >
                                {i + 1}
                              </span>
                              <span className="text-[13px] truncate" style={{ color: 'var(--text-primary)' }}>
                                {exp.title?.trim() ? exp.title : 'Без названия'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 pl-3 flex-shrink-0">
                              <span className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>{pct}%</span>
                              <span className="text-[15px] font-medium whitespace-nowrap"
                                style={{ color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
                                <CountUp value={exp.amount} format={fmtShort} /> ₽
                              </span>
                            </div>
                          </div>
                          <ProgressBar pct={pct} index={i} />
                        </div>
                      )
                    })}
                  </div>
                </Panel>
              )}

            </div>

            {/* ── Main: the plots ── */}
            <div className="min-[1100px]:col-span-2 flex flex-col gap-5 min-w-0">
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
                  <Panel
                    className="animate-fade-in"
                    icon={view === 'bars' ? ChartColumn : Grid3x3}
                    title={view === 'bars' ? 'Траты по дням' : `За год · ${year}`}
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
                        <div className="flex p-0.5 gap-0.5"
                          style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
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
                    <div className="px-6 py-6">
                      {view === 'bars' ? (
                        <BarChart
                          data={dailyDataFull}
                          maxAmount={maxAmount}
                          avg={avgCalendar}
                          active={activeDay}
                          month={month}
                          onOpen={setDetailDay}
                          onSelect={toggleSel}
                          onHover={setChartHover}
                          plotW={600}
                          barH={200}
                          maxBar={24}
                          maxGap={9}
                          labelSize={11}
                          scrollable={false}
                        />
                      ) : (
                        <YearHeatmap
                          daily={stats.year_daily}
                          year={year}
                          active={yearActive}
                          onSelect={toggleYearSel} onOpen={(m, d) => goToDate(year, m, d)}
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
                          label={`${trendItem.label} ${trendItem.year}${trendActive === trendPartial ? ' · пока' : ''}`}
                          amount={trendItem.amount}
                          aria={`Открыть ${trendItem.label} ${trendItem.year}`}
                        />
                      ) : <Hint>наведите на месяц</Hint>
                    }
                  >
                    <div className="px-6 py-6">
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

                  <div className="grid grid-cols-1 min-[1300px]:grid-cols-2 gap-5 items-start">
                    <Panel icon={Hash} title="Месяц в цифрах" className="animate-fade-in delay-3">
                      <MonthNumbers insights={insights} showCount={forecast !== null} desktop
                        onOpenLarge={() => setDrill({ kind: 'large' })} />
                    </Panel>
                    {insights.frequent.length > 0 && (
                      <Panel icon={Repeat2} title="Чаще всего" className="animate-fade-in delay-3">
                        <div className="px-6 pb-3 pt-1">
                          <FrequentList items={insights.frequent} onOpen={g => setDrill({ kind: 'group', key: g.key, title: g.title })} />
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

  /* ── Mobile ───────────────────────────────────────────────── */
  return (
    <div className="relative flex flex-col flex-1 min-h-0">
    <PullToRefresh onRefresh={loadStats} className="flex flex-col flex-1 min-h-0 overflow-y-auto">
      {/* Navy header runs under the translucent status bar, like the home screen.
          Swipe left/right on it to change month. */}
      <header
        {...swipe}
        className="mesh hero on-navy flex-shrink-0 pb-12 text-white animate-fade-in"
        style={{
          ...swipe.style,
          paddingTop: 'calc(env(safe-area-inset-top) + 18px)',
        }}
      >
        <div className="flex items-center justify-between px-5">
          <div className="text-[22px] font-bold tracking-tight">Статистика</div>
          <div className="flex items-center gap-1">
            <button onClick={prevMonth} aria-label="Предыдущий месяц"
              className="glass w-8 h-8 flex items-center justify-center rounded-full transition-all active:scale-90">
              <ChevronLeft />
            </button>
            <div className="min-w-[112px] text-center text-[13px] font-semibold text-white/80">
              {MONTHS_FULL[month - 1]} {year}
            </div>
            <button onClick={nextMonth} disabled={isCurrentMonth} aria-label="Следующий месяц"
              className="glass w-8 h-8 flex items-center justify-center rounded-full transition-all active:scale-90 disabled:opacity-25 disabled:active:scale-100">
              <ChevronRight />
            </button>
          </div>
        </div>

        <div className="px-5 pt-6">
          <div className="text-[12px] font-medium mb-2 text-white/60">
            Потрачено за месяц
          </div>
          <div
            className="whitespace-nowrap"
            style={{
              fontSize: scaledFontSize(stats?.currentmonth ?? 0, 40, 22, 7) + 'px',
              lineHeight: 1.1,
              letterSpacing: '-0.03em', fontWeight: 600,
            }}
          >
            {loading
              ? <span className="inline-block align-middle h-9 w-40 rounded-xl bg-white/15" />
              : stats ? <><CountUp key={statsKey} value={stats.currentmonth} format={fmtShort} /> ₽</> : <span>— ₽</span>}
          </div>
          {delta !== null && (
            <div className="flex items-center gap-2 mt-2.5">
              <span
                className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
                style={{
                  background: delta > 0 ? 'var(--danger-soft)' : 'var(--success-soft)',
                  color: delta > 0 ? 'var(--danger)' : 'var(--success)',
                }}
              >
                {delta > 0 ? '▲' : '▼'} {Math.abs(delta)}%
              </span>
              <span className="text-[12px] text-white/70">
                к прошлому месяцу
              </span>
            </div>
          )}
        </div>
      </header>

      {/* Grey sheet tucked under the header; cards sit on it. */}
      <section
        className="sheet-flow relative -mt-7 flex-1 rounded-t-[28px] bg-background pt-3"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 120px)' }}
      >
      {loading && <StatsSkeleton />}

      {error && (
        <div className="mx-5 mt-3 px-4 py-3 rounded-xl text-[13px]"
          style={{ background: 'var(--danger-soft)', color: 'var(--danger)' }}>
          <p role="alert">{error}</p>
          <button type="button" className="mt-2 rounded px-2 py-1 font-semibold underline" onClick={loadStats}>Повторить</button>
        </div>
      )}

      {isEmpty && (
        <EmptyState
          isCurrentMonth={isCurrentMonth}
          monthName={MONTHS_FULL[month - 1]}
          onAddExpense={onAddExpense}
        />
      )}

      {stats && !loading && (
        <>
          <div className="flex flex-col gap-3 px-4 pt-1">
          {/* Daily bars ⇄ yearly contribution heatmap */}
          <SectionCard
            icon={view === 'bars' ? ChartColumn : Grid3x3}
            title={view === 'bars' ? 'Траты по дням' : 'За год'}
            meta={view === 'year' ? String(year) : null}
            action={
              <div
                className="flex p-0.5 gap-0.5"
                style={{ background: 'var(--bg-surface)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}
              >
                <button
                  onClick={() => changeView('bars')}
                  aria-pressed={view === 'bars'}
                  aria-label="Столбцы по дням"
                  className="w-7 h-7 flex items-center justify-center rounded-md transition-all active:scale-95"
                  style={{ background: view === 'bars' ? 'var(--accent-soft)' : 'transparent', color: view === 'bars' ? 'var(--accent)' : 'var(--text-tertiary)' }}
                >
                  <BarsIcon />
                </button>
                <button
                  onClick={() => changeView('year')}
                  aria-pressed={view === 'year'}
                  aria-label="Тепловая карта года"
                  className="w-7 h-7 flex items-center justify-center rounded-md transition-all active:scale-95"
                  style={{ background: view === 'year' ? 'var(--accent-soft)' : 'transparent', color: view === 'year' ? 'var(--accent)' : 'var(--text-tertiary)' }}
                >
                  <GridIcon />
                </button>
              </div>
            }
          >
            {view === 'bars' ? (
              <>
                {/* Active-day value — tap to open that day */}
                <div className="flex justify-end mb-3" style={{ minHeight: 18 }}>
                  {activeAmount > 0 ? (
                    <button
                      onClick={() => setDetailDay(activeDay)}
                      className="text-[12px] whitespace-nowrap flex items-center gap-1 rounded-md px-1.5 py-0.5 -mr-1.5 transition-colors active:scale-95"
                      style={{ background: 'var(--accent-soft)' }}
                      aria-label={`Траты за ${activeDay} ${monthShort}`}
                    >
                      <span style={{ color: 'var(--accent)' }}>{activeDay} {monthShort} · </span>
                      <span style={{ color: 'var(--accent)', fontWeight: 500 }}>
                        {fmtShort(activeAmount)} ₽
                      </span>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                        stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </button>
                  ) : (
                    <span className="text-[11px]" style={{ color: 'var(--text-ghost)' }}>нажмите на столбец</span>
                  )}
                </div>
                <BarChart
                  data={dailyData}
                  maxAmount={maxAmount}
                  avg={avgCalendar}
                  active={activeDay}
                  month={month}
                  onOpen={setDetailDay}
                  onSelect={toggleSel}
                  onHover={setChartHover}
                />
              </>
            ) : (
              <>
                {/* Active day's value — tap a square to pin it, tap the pill to open */}
                <div className="flex justify-end mb-3" style={{ minHeight: 18 }}>
                  {yearActive ? (
                    <button
                      onClick={() => goToDate(yearActive.year, yearActive.month, yearActive.day)}
                      className="text-[12px] whitespace-nowrap flex items-center gap-1 rounded-md px-1.5 py-0.5 -mr-1.5 transition-colors active:scale-95"
                      style={{ background: 'var(--accent-soft)' }}
                      aria-label={`Траты за ${yearActive.day} ${MONTHS_GEN[yearActive.month - 1]}`}
                    >
                      <span style={{ color: 'var(--accent)' }}>
                        {yearActive.day} {MONTHS_GEN[yearActive.month - 1]} ·{' '}
                      </span>
                      <span style={{ color: 'var(--accent)', fontWeight: 500 }}>
                        {fmtShort(yearActive.amount)} ₽
                      </span>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                        stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </button>
                  ) : (
                    <span className="text-[11px]" style={{ color: 'var(--text-ghost)' }}>нажмите на день</span>
                  )}
                </div>
                <YearHeatmap
                  daily={stats.year_daily}
                  year={year}
                  active={yearActive}
                  onSelect={toggleYearSel} onOpen={(m, d) => goToDate(year, m, d)}
                  onHoverDate={setYearHover}
                />
              </>
            )}
          </SectionCard>

          {/* Stat cards 2×2 grid */}
          <div className="grid grid-cols-2 gap-3">
            {statCards}
          </div>

          <SectionCard icon={Hash} title="Месяц в цифрах" bodyClassName="px-4 pb-2">
            <MonthNumbers insights={insights} showCount={forecast !== null}
              onOpenLarge={() => setDrill({ kind: 'large' })} />
          </SectionCard>

          {/* Top expenses with progress bars */}
          <SectionCard icon={TrendingUp} title="Самые крупные" meta={topShare != null ? `${topShare}% месяца` : null} bodyClassName="px-4 pb-2">
            {(!stats.topexp || stats.topexp.length === 0) && (
              <p className="text-[13px] pt-1" style={{ color: 'var(--text-tertiary)' }}>
                В этом месяце трат нет
              </p>
            )}
            {stats.topexp?.map((exp, i) => {
              const pct = stats.currentmonth > 0
                ? Math.round((exp.amount / stats.currentmonth) * 100)
                : 0
              return (
                <div
                  key={exp.id}
                  className="py-3"
                  style={{ borderTop: i > 0 ? '1px solid var(--border-muted)' : 'none' }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="text-[13px] font-bold w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                        style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                      >
                        {i + 1}
                      </span>
                      <span className="text-[14px] font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                        {exp.title?.trim() ? exp.title : 'Без названия'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 pl-3 flex-shrink-0">
                      <span className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>
                        {pct}%
                      </span>
                      <span
                        className="text-[15px] font-medium whitespace-nowrap"
                        style={{ color: 'var(--text-primary)', letterSpacing: '-0.01em' }}
                      >
                        <CountUp value={exp.amount} format={fmtShort} /> ₽
                      </span>
                    </div>
                  </div>
                  <ProgressBar pct={pct} index={i} />
                </div>
              )
            })}
          </SectionCard>

          {insights.frequent.length > 0 && (
            <SectionCard icon={Repeat2} title="Чаще всего" bodyClassName="px-4 pb-2">
              <FrequentList items={insights.frequent} onOpen={g => setDrill({ kind: 'group', key: g.key, title: g.title })} />
            </SectionCard>
          )}

          {/* Monthly trend — last 6 months */}
          <SectionCard
            icon={CalendarRange}
            title="Последние 6 месяцев"
            action={
              trendItem && trendItem.amount > 0 ? (
                <button
                  onClick={() => goToMonth(trendItem.year, trendItem.month)}
                  className="text-[12px] whitespace-nowrap flex items-center gap-1 rounded-md px-1.5 py-0.5 -mr-1.5 transition-colors active:scale-95"
                  style={{ background: 'var(--accent-soft)' }}
                  aria-label={`Открыть ${trendItem.label} ${trendItem.year}`}
                >
                  <span style={{ color: 'var(--accent)' }}>{trendItem.label}{trendActive === trendPartial ? ' (пока)' : ''} · </span>
                  <span style={{ color: 'var(--accent)', fontWeight: 500 }}>
                    {fmtShort(trendItem.amount)} ₽
                  </span>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
                    stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              ) : (
                <span className="text-[11px]" style={{ color: 'var(--text-ghost)' }}>нажмите на месяц</span>
              )
            }
          >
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
          </SectionCard>
          </div>
        </>
      )}
      </section>
    </PullToRefresh>

    {dayDetail}
    {drillDetail}
    </div>
  )
}

/* ────────────────────────── desktop building blocks ────────────────────────── */

/** Titled card. `action` sits opposite the title in the header strip. */
function Panel({ icon, title, action, className = '', children }) {
  return (
    <section className={`rounded-2xl bg-card shadow-soft ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-4 px-6 pb-1 pt-5">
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
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className="w-7 h-7 flex items-center justify-center rounded-md transition-all"
      style={{
        background: active ? 'var(--accent-soft)' : 'transparent',
        color: active ? 'var(--accent)' : 'var(--text-tertiary)',
      }}
    >
      {children}
    </button>
  )
}

/** The accent "27 Aug · 4 200 ₽ ›" chip that drills into a day or month. */
function ValuePill({ onClick, label, amount, aria }) {
  return (
    <button
      onClick={onClick}
      aria-label={aria}
      className="text-[12px] whitespace-nowrap flex items-center gap-1 rounded-md px-2 py-1 transition-colors"
      style={{ background: 'var(--accent-soft)' }}
    >
      <span style={{ color: 'var(--accent)' }}>{label} · </span>
      <span style={{ color: 'var(--accent)', fontWeight: 500 }}>
        {fmtShort(amount)} ₽
      </span>
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none"
        stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="9 18 15 12 9 6" />
      </svg>
    </button>
  )
}

function Hint({ children }) {
  return <span className="text-[11px]" style={{ color: 'var(--text-ghost)' }}>{children}</span>
}

function DesktopChartSkeleton() {
  return (
    <div className="animate-fade-in flex flex-col gap-5">
      <div className="skeleton" style={{ height: 300, borderRadius: 'var(--radius-lg)' }} />
      <div className="skeleton" style={{ height: 220, borderRadius: 'var(--radius-lg)' }} />
    </div>
  )
}

function StatsSkeleton() {
  return (
    <div className="animate-fade-in">
      {/* Chart placeholder */}
      <div className="mx-4 mt-4 mb-5">
        <div className="flex items-center justify-between mb-3">
          <div className="skeleton h-3 w-24" />
          <div className="skeleton h-3 w-16" />
        </div>
        <div className="skeleton w-full" style={{ height: 90, borderRadius: 'var(--radius-md)' }} />
      </div>

      <div className="mx-5" style={{ borderTop: '1px solid var(--border-subtle)' }} />

      {/* 2×2 stat cards */}
      <div className="mx-4 mt-4 grid grid-cols-2 gap-3 mb-5">
        {[0, 1, 2, 3].map(i => (
          <div
            key={i}
            className="p-4"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)' }}
          >
            <div className="skeleton h-3 w-16 mb-3" />
            <div className="skeleton h-5 w-20" />
          </div>
        ))}
      </div>

      <div className="mx-5" style={{ borderTop: '1px solid var(--border-subtle)' }} />

      {/* Top expenses */}
      <div className="px-5 pt-4">
        <div className="skeleton h-3 w-24 mb-4" />
        {[0, 1, 2].map(i => (
          <div key={i} className="py-3" style={{ borderTop: i > 0 ? '1px solid var(--border-muted)' : 'none' }}>
            <div className="flex items-center justify-between mb-2">
              <div className="skeleton h-3 w-28" />
              <div className="skeleton h-3 w-14" />
            </div>
            <div className="skeleton h-[3px] w-full" />
          </div>
        ))}
      </div>
    </div>
  )
}

function EmptyState({ isCurrentMonth, monthName, onAddExpense }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-8 py-16 animate-fade-in">
      <div
        className="w-14 h-14 rounded-full flex items-center justify-center mb-5"
        style={{ background: 'var(--accent-soft)' }}
      >
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none"
          stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <line x1="3" y1="21" x2="21" y2="21" />
          <rect x="5" y="11" width="3.4" height="7" rx="1" />
          <rect x="10.3" y="7" width="3.4" height="11" rx="1" />
          <rect x="15.6" y="13" width="3.4" height="5" rx="1" />
        </svg>
      </div>

      <h3 className="text-[16px] font-medium mb-2" style={{ color: 'var(--text-primary)' }}>
        {isCurrentMonth ? 'Пока нет трат' : `За ${monthName.toLowerCase()} трат нет`}
      </h3>
      <p className="text-[13px] leading-relaxed max-w-[240px]" style={{ color: 'var(--text-secondary)' }}>
        {isCurrentMonth
          ? 'Добавьте первую трату — здесь появится разбивка расходов.'
          : 'В этом месяце ничего не записано.'}
      </p>

      {isCurrentMonth && onAddExpense && (
        <button
          onClick={() => onAddExpense()}
          className="mt-6 px-5 h-10 rounded-full text-[13px] font-medium active:scale-95 transition-transform"
          style={{ background: 'var(--accent)', color: '#fff', boxShadow: '0 0 20px var(--accent-glow)' }}
        >
          Добавить расход
        </button>
      )}
    </div>
  )
}

/**
 * Daily bars. `plotW` is the width the bar geometry is fitted to (the svg then
 * scales to its container via the viewBox); `maxBar` / `maxGap` cap how fat the
 * bars may get, which is the only thing that differs between the two layouts.
 */
function BarChart({
  data, maxAmount, active, month, onSelect, onHover, onOpen, avg = 0,
  plotW = 280, barH = 72, maxBar = 12, maxGap = 3, labelSize = 8, scrollable = true,
}) {
  const reduced = usePrefersReducedMotion()
  const [animated, setAnimated] = useState(false)
  const BAR_H = barH
  const slot = Math.floor(plotW / Math.max(data.length, 1))
  const barWidth = Math.max(4, Math.min(maxBar, slot - 2))
  const gap = Math.max(1, Math.min(maxGap, slot - barWidth))
  const totalW = data.length * (barWidth + gap) - gap
  const svgW = Math.max(totalW, plotW)
  const gradId = 'bar-grad'
  const dayProps = useChartDays(data.filter(d => d.amount > 0).map(d => d.day), (_, day) => onOpen(day))

  useEffect(() => {
    if (reduced) { setAnimated(true); return }
    setAnimated(false)
    const id = setTimeout(() => setAnimated(true), 30)
    return () => clearTimeout(id)
  }, [month, reduced])

  return (
    <div>
      {/* The phone keeps a horizontal scroll so bars stay tappable at a fixed
          minimum width; the desktop panel is wide enough to let the viewBox
          simply scale the whole month down to fit. */}
      <div style={{ overflowX: scrollable ? 'auto' : 'visible' }}>
      <svg
        viewBox={`0 0 ${svgW} ${BAR_H + labelSize * 2.25}`}
        width="100%"
        style={{ display: 'block', minWidth: scrollable ? Math.min(totalW, plotW) : 0, overflow: 'visible' }}
        role="group"
        aria-label={`Траты по дням, максимум ${fmtShort(maxAmount)} ₽. Стрелки выбирают день, Enter открывает операции.`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-top)" stopOpacity="0.9" />
            <stop offset="100%" stopColor="var(--chart-bottom)" stopOpacity="0.35" />
          </linearGradient>
        </defs>

        {/* Baseline */}
        <line
          x1={0} y1={BAR_H} x2={svgW} y2={BAR_H}
          stroke="var(--border-subtle)" strokeWidth="0.5"
        />

        {data.map((d, i) => {
          const fullBarH = d.amount > 0 ? Math.max(3, (d.amount / maxAmount) * BAR_H) : 2
          const x = i * (barWidth + gap)
          const isActive = d.day === active
          const hasData = d.amount > 0
          const delay = i * 0.012

          return (
            <g
              key={d.day}
              {...(hasData && dayProps(d.day, month, d.day, d.amount))}
              onMouseEnter={() => hasData && onHover?.(d.day)}
              onMouseLeave={() => onHover?.(null)}
              onClick={() => hasData && onSelect?.(d.day)}
              style={{ cursor: hasData ? 'pointer' : 'default' }}
            >
              {/* Full-height transparent hit target — makes tiny bars tappable on touch */}
              <rect x={x} y={0} width={barWidth + gap} height={BAR_H} fill="transparent" />

              {/* Bar — grows from bottom via scaleY */}
              <g transform={`translate(${x}, ${BAR_H})`}>
                <rect
                  x={0}
                  y={-fullBarH}
                  width={barWidth}
                  height={fullBarH}
                  rx={Math.min(2, barWidth / 2)}
                  fill={!hasData ? 'var(--bg-elevated)' : isActive ? 'var(--chart-active)' : `url(#${gradId})`}
                  style={{
                    transformOrigin: '0px 0px',
                    transform: animated ? 'scaleY(1)' : 'scaleY(0)',
                    transition: reduced
                      ? 'fill 0.12s'
                      : `transform 0.45s cubic-bezier(0.34,1.2,0.64,1) ${delay}s, fill 0.12s`,
                  }}
                />
              </g>

              {/* Day label — every 5th day, plus the active one for clarity */}
              {(d.day === 1 || d.day % 5 === 0 || isActive) && (
                <text
                  x={x + barWidth / 2}
                  y={BAR_H + labelSize * 1.75}
                  textAnchor="middle"
                  fontSize={labelSize}
                  fontWeight={isActive ? 600 : 400}
                  fill={isActive ? 'var(--accent)' : 'var(--text-secondary)'}
                >
                  {d.day}
                </text>
              )}
            </g>
          )
        })}

        {/* Average per calendar day — dashed reference over the bars */}
        {avg > 0 && avg <= maxAmount && (() => {
          const y = BAR_H - (avg / maxAmount) * BAR_H
          return (
            <g pointerEvents="none">
              <line
                x1={0} y1={y} x2={svgW} y2={y}
                stroke="var(--text-tertiary)" strokeWidth={labelSize > 8 ? 1 : 0.6}
                strokeDasharray={labelSize > 8 ? '5 4' : '3 2.5'} opacity={0.8}
              />
              <text
                x={svgW} y={y - labelSize * 0.45}
                textAnchor="end" fontSize={labelSize}
                fill="var(--text-tertiary)"
              >
                среднее {fmtShort(avg)}
              </text>
            </g>
          )
        })()}
      </svg>
      </div>
    </div>
  )
}

function StatCard({ icon: Icon, label, value, unit = '₽', sub, subTitle, accent = false }) {
  // «Прогноз» is the one forward-looking figure, so it gets the theme gradient.
  return (
    <div
      className={`flex flex-col rounded-2xl p-4 ${accent ? 'on-navy text-white' : 'bg-card shadow-soft'}`}
      style={accent ? { backgroundColor: 'var(--mesh-top)', backgroundImage: 'var(--navy-gradient)', boxShadow: '0 14px 30px -16px rgba(14,20,48,0.6)' } : undefined}
    >
      <div className={`mb-2 flex items-start gap-1.5 text-[12px] font-semibold leading-tight ${accent ? 'text-white/70' : 'text-muted-foreground'}`}>
        {Icon && <Icon className="mt-px h-3.5 w-3.5 flex-shrink-0" strokeWidth={2.2} />}
        <span>{label}</span>
      </div>
      <div
        className="whitespace-nowrap font-semibold tracking-tight"
        style={{ fontSize: scaledFontSize(value, 22, 15, 6) + 'px', lineHeight: 1.15 }}
      >
        <CountUp value={value} format={fmtShort} />{unit && ` ${unit}`}
      </div>
      {sub && (
        <div className={`mt-1.5 overflow-hidden text-ellipsis whitespace-nowrap text-[11px] leading-snug ${accent ? 'text-white/60' : 'text-muted-foreground'}`}
          title={subTitle}>
          {sub}
        </div>
      )}
    </div>
  )
}

/** Label — value rows: operation-level and day-level figures for the month. */
function MonthNumbers({ insights, showCount, onOpenLarge, desktop = false }) {
  const { count, avgCheck, median, noSpend, completedDays, large } = insights
  const rows = [
    showCount && { icon: Receipt, label: 'Операции', value: count },
    { icon: Wallet, label: 'Средний чек', value: `${fmtShort(avgCheck)} ₽` },
    { icon: Scale, label: 'Типичная покупка', value: `${fmtShort(median)} ₽`, hint: 'медиана: половина дешевле, половина дороже' },
    completedDays > 0 && {
      icon: CalendarX,
      label: 'Дни без трат',
      value: <>{noSpend}<span style={{ color: 'var(--text-tertiary)' }}> / {completedDays}</span></>,
    },
    large && {
      icon: Flame,
      label: 'Крупные траты',
      hint: `от ${fmtShort(large.threshold)} ₽ · втрое больше типичной`,
      onClick: large.count > 0 ? onOpenLarge : null,
      value: large.count > 0
        ? <>{large.count}<span className="text-[12px] font-normal" style={{ color: 'var(--text-tertiary)', fontFamily: 'var(--font-ui)' }}> · {large.share}% от всех</span></>
        : '—',
    },
  ].filter(Boolean)

  return (
    <div className={desktop ? 'px-6 py-1' : ''}>
      {rows.map((r, i) => {
        const Row = r.onClick ? 'button' : 'div'
        return (
          <Row
            key={r.label}
            {...(r.onClick ? { type: 'button', onClick: r.onClick, 'aria-label': `Показать: ${r.label.toLowerCase()}` } : {})}
            className={`w-full text-left flex items-center justify-between gap-3 py-2.5 ${r.onClick ? 'group rounded-lg transition-colors active:scale-[0.99] hover:bg-[var(--bg-elevated)] -mx-2 px-2' : ''}`}
            style={{
              borderTop: i > 0 ? '1px solid var(--border-muted)' : 'none',
              width: r.onClick ? 'calc(100% + 16px)' : undefined,
            }}
          >
            <div className="flex min-w-0 items-start gap-2.5">
              {r.icon && <r.icon className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-foreground" strokeWidth={2} />}
              <div className="min-w-0">
              <div className="text-[13px] font-medium" style={{ color: 'var(--text-primary)' }}>{r.label}</div>
              {r.hint && (
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-tertiary)' }}>{r.hint}</div>
              )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <div
                className="text-[14px] font-semibold whitespace-nowrap"
                style={{ color: 'var(--text-primary)', letterSpacing: '-0.01em' }}
              >
                {r.value}
              </div>
              {r.onClick && <RowChevron />}
            </div>
          </Row>
        )
      })}
    </div>
  )
}

function RowChevron() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="flex-shrink-0"
      stroke="var(--text-tertiary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  )
}

/** Repeated purchases this month: title, how many times, how much in total. Tap → every one of them. */
function FrequentList({ items, onOpen }) {
  return items.map((g, i) => (
    <button
      key={g.key}
      type="button"
      onClick={() => onOpen?.(g)}
      aria-label={`Все траты «${g.title}»`}
      className="flex items-center justify-between gap-3 py-2.5 -mx-2 px-2 text-left rounded-lg transition-colors active:scale-[0.99] hover:bg-[var(--bg-elevated)]"
      style={{ width: 'calc(100% + 16px)', borderTop: i > 0 ? '1px solid var(--border-muted)' : 'none' }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <span
          className="text-[11px] font-bold px-2 h-6 min-w-[32px] rounded-full flex items-center justify-center flex-shrink-0 bg-primary text-primary-foreground"
        >
          ×{g.count}
        </span>
        <span className="text-[14px] font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{g.title}</span>
      </div>
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <span
          className="text-[14px] font-medium whitespace-nowrap"
          style={{ color: 'var(--text-primary)', letterSpacing: '-0.01em' }}
        >
          {fmtShort(g.sum)} ₽
        </span>
        <RowChevron />
      </div>
    </button>
  ))
}

function ProgressBar({ pct, index }) {
  const reduced = usePrefersReducedMotion()
  const [width, setWidth] = useState(reduced ? pct : 0)

  useEffect(() => {
    if (reduced) { setWidth(pct); return }
    const id = setTimeout(() => setWidth(pct), 60 + index * 80)
    return () => clearTimeout(id)
  }, [pct, index, reduced])

  return (
    <div
      className="h-[3px] w-full rounded-full overflow-hidden"
      style={{ background: 'var(--bg-elevated)' }}
    >
      <div
        className="h-full rounded-full"
        style={{
          width: `${width}%`,
          background: 'linear-gradient(90deg, rgb(var(--accent-rgb) / 0.5) 0%, var(--accent) 100%)',
          transition: reduced ? 'none' : 'width 0.6s cubic-bezier(0.34,1.1,0.64,1)',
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

function ChevronLeft() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
      stroke="var(--text-secondary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  )
}

function ChevronRight() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
      stroke="var(--text-secondary)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  )
}

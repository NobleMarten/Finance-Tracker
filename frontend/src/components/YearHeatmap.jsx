import { ChevronRight } from 'lucide-react'
import MoneyAmount from './MoneyAmount'
import { haptic } from '../lib/haptics'
import { useMemo } from 'react'
import { useChartDays } from '../hooks/useChartDays'
import { heatColor } from '../utils/heatmap'
import { MONTHS_SHORT, MONTHS_GEN } from '../utils/months'

const GAP = 3
const LABEL_H = 20
const DAY_MS = 86400000

function buildCalendar(daily, year, CELL, today) {
  const STEP = CELL + GAP
  // Aggregate spend per calendar day of `year`.
  const byKey = new Map()
  let max = 1
  for (const row of daily) {
    const [y, month, day] = row.date.split('-').map(Number)
    if (y !== year) continue
    const key = `${month - 1}-${day}`
    byKey.set(key, row.amount)
    if (row.amount > max) max = row.amount
  }

  const jan1 = new Date(year, 0, 1)
  // Stop at today for the current year (GitHub-style); full year for past years.
  const endDate = year === today.getFullYear()
    ? new Date(today.getFullYear(), today.getMonth(), today.getDate())
    : new Date(year, 11, 31)
  // Monday on or before Jan 1 — column 0 starts there.
  const startMonday = new Date(year, 0, 1)
  startMonday.setDate(jan1.getDate() - ((jan1.getDay() + 6) % 7))
  const totalDays = Math.round((endDate - startMonday) / DAY_MS) + 1
  const weeks = Math.ceil(totalDays / 7)
  const W = Math.max(28, weeks * STEP)
  const H = 7 * STEP - GAP

  const cells = []
  const monthFirstCol = {}
  for (let idx = 0; idx < totalDays; idx++) {
    const date = new Date(startMonday.getFullYear(), startMonday.getMonth(), startMonday.getDate() + idx)
    if (date.getFullYear() !== year) continue // skip leading/trailing padding days
    const col = Math.floor(idx / 7)
    const row = idx % 7
    const m = date.getMonth()
    const day = date.getDate()
    if (monthFirstCol[m] === undefined) monthFirstCol[m] = col
    const amount = byKey.get(`${m}-${day}`) || 0
    cells.push({ x: col * STEP, y: row * STEP, m, day, amount })
  }

  const peak = cells.find(c => c.amount === max)
  const days = cells.flatMap((c, i) => c.amount > 0 ? [i] : [])
  return { W, H, cells, monthFirstCol, max, peak, days }
}

export default function YearHeatmap({ daily, year, active, onSelect, onOpen, onHoverDate, cellSize = 21 }) {
  const CELL = cellSize
  const STEP = CELL + GAP
  const midnight = new Date().setHours(0, 0, 0, 0)
  const { W, H, cells, monthFirstCol, max, peak, days } = useMemo(
    () => buildCalendar(daily, year, cellSize, new Date(midnight)),
    [daily, year, cellSize, midnight],
  )
  const dayProps = useChartDays(days, onOpen)

  return (
    <div className="qg-heatmap">
      <div className="flex items-start gap-2">
        <div aria-hidden="true" className="shrink-0 text-[11px] font-semibold text-[var(--qg-quiet)]" style={{ paddingTop: LABEL_H }}>
          {['Пн', 'Ср', 'Пт', 'Вс'].map(label => (
            <div key={label} style={{ lineHeight: CELL + 'px', marginBottom: label === 'Вс' ? 0 : STEP + GAP }}>{label}</div>
          ))}
        </div>
        {/* Right-align the scroll origin even after rotation. Dates still run left to right. */}
        <div className="min-w-0 flex-1">
          <div dir="rtl" className="overflow-x-auto no-scrollbar" style={{ width: `round(down, 100%, ${STEP}px)` }}>
            <svg direction="ltr" width={W} height={H + LABEL_H} style={{ display: 'block' }} role="group" aria-label={`Тепловая карта трат за ${year}. Стрелки выбирают день, Enter открывает операции.`}>
              {Object.entries(monthFirstCol).map(([m, col]) => (
                <text key={m} x={Math.max(0, Math.min(col * STEP, W - 25))} y={12} fontSize="12" fontWeight="600" fill="var(--qg-secondary)">
                  {MONTHS_SHORT[m]}
                </text>
              ))}
              <g transform={`translate(0, ${LABEL_H})`}>
                {cells.map((c, i) => {
                  const hasData = c.amount > 0
                  const cell = { year, month: c.m + 1, day: c.day, amount: c.amount }
                  const isActive = active && active.month === cell.month && active.day === cell.day
                  return (
                    <rect
                      key={i}
                      {...(hasData && dayProps(i, cell.month, cell.day, cell.amount))}
                      x={c.x}
                      y={c.y}
                      width={CELL}
                      height={CELL}
                      rx="4"
                      fill={heatColor(c.amount, max)}
                      stroke={isActive ? 'var(--qg-primary)' : 'none'}
                      strokeWidth={isActive ? 2 : 0}
                      aria-pressed={hasData ? Boolean(isActive) : undefined}
                      style={{ cursor: hasData ? 'pointer' : 'default' }}
                      onClick={() => hasData && onSelect?.(cell)}
                      onMouseEnter={() => hasData && onHoverDate?.(cell)}
                      onMouseLeave={() => onHoverDate?.(null)}
                    />
                  )
                })}
              </g>
            </svg>
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[12px] font-medium text-[var(--qg-secondary)]">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[3px]" style={{ background: heatColor(0, 4) }} />
          Без трат
        </span>
        <span className="flex items-center gap-1">
          <span>Меньше</span>
          {[1, 2, 3, 4].map(level => (
            <span key={level} className="h-3 w-3 rounded-[3px]" style={{ background: heatColor(level, 4) }} />
          ))}
          <span>Больше</span>
        </span>
      </div>
      {peak && (
        <button
          type="button"
          className="mt-3 flex min-h-11 w-full flex-wrap items-center justify-between gap-x-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[13px] font-semibold active:bg-white/10"
          onClick={() => { haptic(); onOpen(peak.m + 1, peak.day) }}
        >
          <span className="text-[var(--qg-secondary)]">Максимум · {peak.day} {MONTHS_GEN[peak.m]}</span>
          <span className="flex items-center gap-1 text-[var(--qg-accent)]">
            <MoneyAmount rub={peak.amount} />
            <ChevronRight className="h-4 w-4" />
          </span>
        </button>
      )}
    </div>
  )
}

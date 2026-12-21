import { useRef, useEffect } from 'react'
import { useChartDays } from '../hooks/useChartDays'
import { heatColor } from '../utils/heatmap'
import { MONTHS_SHORT } from '../utils/months'

const GAP = 3
const LABEL_H = 14
const DAY_MS = 86400000

/**
 * GitHub-contributions-style heatmap of daily spending across a whole year.
 * Columns = ISO weeks (Monday-first), rows = weekdays. Uses complete daily
 * aggregates returned by the backend. Horizontally scrollable. Tapping a day with spending calls
 * `onSelect({ year, month, day, amount })` (1-based month) to pin it; hovering
 * calls `onHoverDate(cell | null)`. `active` is the currently highlighted cell.
 *
 * `cellSize` scales the grid: 11px keeps a full year swipeable on a phone, the
 * desktop layout has the room to run it larger and fit the whole year at once.
 */
export default function YearHeatmap({ daily, year, active, onSelect, onOpen, onHoverDate, cellSize = 11 }) {
  const CELL = cellSize
  const STEP = CELL + GAP
  const scrollRef = useRef(null)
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
  const today = new Date()
  const endDate = year === today.getFullYear()
    ? new Date(today.getFullYear(), today.getMonth(), today.getDate())
    : new Date(year, 11, 31)
  // Monday on or before Jan 1 — column 0 starts there.
  const startMonday = new Date(year, 0, 1)
  startMonday.setDate(jan1.getDate() - ((jan1.getDay() + 6) % 7))
  const totalDays = Math.round((endDate - startMonday) / DAY_MS) + 1
  const weeks = Math.ceil(totalDays / 7)
  const W = weeks * STEP - GAP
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

  const dayProps = useChartDays(cells.flatMap((c, i) => c.amount > 0 ? [i] : []), onOpen)

  // Start scrolled to the right edge so the most recent days (near today) are visible.
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [year, W])

  return (
    <div ref={scrollRef} className="overflow-x-auto no-scrollbar">
      <svg width={W} height={H + LABEL_H} style={{ display: 'block' }} role="group" aria-label={`Тепловая карта трат за ${year}. Стрелки выбирают день, Enter открывает операции.`}>
        {Object.entries(monthFirstCol).map(([m, col]) => (
          <text key={m} x={col * STEP} y={10} fontSize="9" fill="var(--text-tertiary)">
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
                rx="2"
                fill={heatColor(c.amount, max)}
                stroke={isActive ? 'var(--accent)' : 'none'}
                strokeWidth={isActive ? 1.5 : 0}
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
  )
}

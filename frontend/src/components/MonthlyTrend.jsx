import { useChartEntrance } from '../hooks/useChartEntrance'
import { useDisplay } from '../context/DisplayContext'

/**
 * QuietGlass monthly-total trend (last N months). Respects active currency
 * (RUB/USD) and privacy mode from DisplayContext.
 */
export default function MonthlyTrend({
  data, max, active, onSelect, onHover, trackHeight = 76, barMax = 28,
  avg = null, partialIndex = null, forecast = null,
}) {
  const { formatPlain } = useDisplay()
  const TRACK_H = trackHeight
  const LABEL_H = 22
  const chart = useChartEntrance()

  const scale = (v) => (v / max) * TRACK_H
  const avgY = avg > 0 ? TRACK_H - scale(avg) : null

  return (
    <div>
      <div ref={chart} className="relative">
        {avgY !== null && (
          <div
            className="pointer-events-none absolute left-0 right-0 z-10"
            style={{ top: avgY, borderTop: '1px dashed rgba(255,255,255,0.48)' }}
          />
        )}

        <div className="flex gap-2">
          {data.map((m, i) => {
            const isActive = i === active
            const isPartial = i === partialIndex
            const hasData = m.amount > 0
            const h = hasData ? Math.max(5, scale(m.amount)) : 3
            const fh = isPartial && forecast > m.amount ? scale(forecast) : 0
            return (
              <button
                key={`${m.year}-${m.month}`}
                type="button"
                onClick={() => hasData && onSelect?.(i)}
                onMouseEnter={() => hasData && onHover?.(i)}
                onMouseLeave={() => onHover?.(null)}
                className="flex flex-1 flex-col items-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)] rounded-md"
                style={{ cursor: hasData ? 'pointer' : 'default' }}
                aria-label={isPartial ? `${m.label}, месяц идёт` : m.label}
              >
                <div className="relative flex w-full items-end justify-center" style={{ height: TRACK_H }}>
                  {fh > 0 && (
                    <div
                      className="qg-bar pointer-events-none absolute bottom-0 w-full rounded-[6px]"
                      style={{
                        maxWidth: barMax,
                        height: fh,
                        '--delay': `${i * 30 + 80}ms`,
                        border: '1px dashed rgb(var(--accent-rgb) / 0.55)',
                        background: 'rgb(var(--accent-rgb) / 0.08)',
                      }}
                    />
                  )}
                  <div
                    className="qg-bar relative w-full rounded-t-[6px] rounded-b-[3px]"
                    style={{
                      maxWidth: barMax,
                      height: h,
                      '--delay': `${i * 30}ms`,
                      background: !hasData
                        ? 'rgba(255, 255, 255, 0.07)'
                        : isActive
                          ? 'linear-gradient(180deg, var(--qg-barLight) 0%, var(--qg-barMid) 55%, var(--qg-barEnd) 100%)'
                          : isPartial
                            ? 'repeating-linear-gradient(135deg, rgb(var(--accent-rgb) / 0.55) 0 4px, rgb(var(--accent-rgb) / 0.25) 4px 8px)'
                            : 'linear-gradient(180deg, var(--qg-dormantTop) 0%, var(--qg-dormantEnd) 100%)',
                    }}
                  />
                </div>
                <span
                  className="flex items-center justify-center gap-1 text-[12px] font-semibold"
                  style={{ height: LABEL_H, color: isActive ? 'var(--qg-accent)' : 'var(--qg-quiet)' }}
                >
                  {m.label}
                  {isPartial && (
                    <span className="h-1 w-1 rounded-full" style={{ background: 'var(--qg-accent)' }} />
                  )}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {(partialIndex !== null || avgY !== null) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[var(--qg-quiet)]">
          {avgY !== null && (
            <span className="flex items-center gap-1.5">
              <span className="w-3 border-t border-dashed border-white/35" />
              среднее за полные месяцы · {formatPlain(avg)}
            </span>
          )}
          {partialIndex !== null && forecast > 0 && (
            <span className="flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-[2px]"
                style={{ border: '1px dashed rgb(var(--accent-rgb) / 0.7)' }}
              />
              {data[partialIndex].label} · прогноз {formatPlain(forecast)}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

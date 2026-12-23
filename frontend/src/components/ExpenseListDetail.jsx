import { X } from 'lucide-react'
import { fmtTime, scaledFontSize, titleOf } from '../utils/format'
import { MONTHS_GEN } from '../utils/months'
import { plural } from '../utils/plural'
import { useIsDesktop } from '../hooks/useMediaQuery'
import ResponsiveSheet from './ResponsiveSheet'
import { CategoryTile } from './TxRow'
import MoneyAmount from './MoneyAmount'
import { useExpensePage } from '../hooks/useExpensePage'
import TransactionPagination from './TransactionPagination'
import { Button } from './ui/button'

/**
 * QuietGlass drill-down sheet / dialog listing a filtered page of expenses
 * (matches `dayDetail` in QuietGlass/index.elyx, also used for Stats drill-downs).
 */
export default function ExpenseListDetail({
  title, subtitle, filter, summaryRevision, total, count, figures = [], note, strip, shareOf,
  action, footerAction, onEdit, onClose,
}) {
  const isDesktop = useIsDesktop()
  const page = useExpensePage(filter, summaryRevision)
  const rows = page.items
  const perDay = new Map()
  for (const day of strip?.daily ?? []) {
    perDay.set(Number(day.date.split('-')[2]), day.count)
  }

  return (
    <ResponsiveSheet
      open
      onOpenChange={(o) => { if (!o) onClose() }}
      title={title}
      dialogClassName="max-w-[500px] h-[min(700px,86vh)]"
      sheetClassName="max-h-[86dvh]"
    >
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Header */}
        <div className="flex-shrink-0 px-5 pb-2 pt-3 lg:pr-14 lg:pt-6">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-[19px] font-bold tracking-[-0.02em] text-[var(--qg-primary)]">
                {title}
              </div>
              {subtitle && (
                <div className="mt-0.5 text-[12px] font-medium text-[var(--qg-quiet)]">{subtitle}</div>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {action}
              {!isDesktop && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Закрыть"
                  className="-mr-1.5 flex h-[44px] w-[44px] items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
                >
                  <span className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-white/[0.055] text-[var(--qg-secondary)] transition-colors active:scale-90">
                    <X className="h-[18px] w-[18px]" strokeWidth={2.1} />
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-5">
          {/* Total & count */}
          <div className="px-5 pb-4 pt-2">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div
                className="whitespace-nowrap font-bold tracking-[-0.03em] text-[var(--qg-primary)]"
                style={{ fontSize: scaledFontSize(total ?? 0, 32, 22, 7), lineHeight: 1.15 }}
              >
                {total === null
                  ? <span aria-label="Итог загружается">—</span>
                  : <MoneyAmount rub={total} />}
              </div>
              {count !== null && count !== undefined && (
                <p className="shrink-0 text-[14px] font-medium tracking-[-0.01em] text-[var(--qg-secondary)]">
                  {count} {plural(count, 'операция', 'операции', 'операций')}
                </p>
              )}
            </div>
            {note && (
              <div className="mt-2 text-[12px] leading-relaxed text-[var(--qg-quiet)]">
                {note}
              </div>
            )}
          </div>

          {figures.length > 0 && (
            <div
              className="mx-5 mb-4 grid gap-2"
              style={{ gridTemplateColumns: `repeat(${figures.length}, minmax(0, 1fr))` }}
            >
              {figures.map(f => (
                <div
                  key={f.label}
                  className="min-w-0 rounded-[16px] border border-white/[0.08] bg-white/[0.04] px-3 py-2.5"
                >
                  <div className="mb-1 truncate text-[11px] font-medium text-[var(--qg-quiet)]">{f.label}</div>
                  <div className="truncate whitespace-nowrap text-[14px] font-semibold tracking-[-0.01em] text-[var(--qg-primary)]">
                    {f.value}
                  </div>
                </div>
              ))}
            </div>
          )}

          {strip && <DayStrip daysInMonth={strip.daysInMonth} today={strip.today} perDay={perDay} />}

          {/* Expense list */}
          <div className="qg-glass-card mx-5 px-4 py-1">
            {page.loading ? (
              <p role="status" className="py-8 text-center text-[13px] text-[var(--qg-quiet)]">
                Загружаем траты…
              </p>
            ) : page.error && !page.loaded ? (
              <div className="py-6 text-center">
                <p role="alert" className="mb-3 text-[13px] text-[var(--danger)]">{page.error}</p>
                <Button type="button" variant="outline" onClick={page.retry}>Повторить</Button>
              </div>
            ) : rows.length === 0 ? (
              <p className="py-7 text-center text-[13px] text-[var(--qg-quiet)]">
                Операций пока нет
              </p>
            ) : (
              rows.map((t, i) => {
                const pct = shareOf > 0 ? Math.round((t.amount / shareOf) * 100) : null
                return (
                  <div key={t.id}>
                    {i > 0 && (
                      <div className="ml-[51px] h-px" style={{ background: 'var(--qg-divider)' }} />
                    )}
                    <button
                      type="button"
                      onClick={() => onEdit?.(t)}
                      className="-mx-2 block w-[calc(100%+16px)] rounded-xl px-2 py-2.5 text-left transition-colors duration-150 hover:bg-white/[0.04] active:bg-white/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
                    >
                      <span className="flex items-center justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-3">
                          <CategoryTile title={t.description} />
                          <span className="flex min-w-0 flex-col">
                            <span className="truncate text-[15px] font-semibold tracking-[-0.01em] text-[var(--qg-primary)]">
                              {titleOf(t)}
                            </span>
                            <span className="mt-0.5 text-[12px] font-medium tracking-[-0.01em] text-[var(--qg-quiet)]">
                              {t.ts.getDate()} {MONTHS_GEN[t.ts.getMonth()]} · {fmtTime(t.ts)}
                            </span>
                          </span>
                        </span>
                        <span className="flex flex-shrink-0 items-center gap-2 pl-2">
                          {pct !== null && (
                            <span className="text-[12px] font-medium text-[var(--qg-quiet)]">{pct}%</span>
                          )}
                          <span className="whitespace-nowrap text-[16px] font-semibold tracking-[-0.02em] text-[var(--qg-primary)]">
                            <MoneyAmount rub={t.amount} signed />
                          </span>
                        </span>
                      </span>
                      {pct !== null && (
                        <span
                          className="ml-[51px] mt-2.5 block h-[3px] overflow-hidden rounded-full bg-white/[0.08]"
                          style={{ width: 'calc(100% - 51px)' }}
                        >
                          <span
                            className="block h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              background: 'linear-gradient(90deg, var(--qg-barMid) 0%, var(--qg-barLight) 100%)',
                            }}
                          />
                        </span>
                      )}
                    </button>
                  </div>
                )
              })
            )}
          </div>

          <TransactionPagination
            count={rows.length}
            ready={page.loaded}
            hasMore={page.hasMore}
            loadingMore={page.loadingMore}
            error={page.error}
            onLoadMore={page.loadMore}
            note="Остальные операции можно загрузить следующей страницей."
            completeNote="Все операции этого списка загружены."
          />
        </div>

        {footerAction && (
          <div className="flex-shrink-0 px-5 pb-5 pt-2">
            {footerAction}
          </div>
        )}
      </div>
    </ResponsiveSheet>
  )
}

/** One cell per day of the month; filled where the purchase happened (brighter = several). */
function DayStrip({ daysInMonth, today, perDay }) {
  return (
    <div className="mx-5 mb-4">
      <div className="mb-2 text-[11px] font-medium text-[var(--qg-quiet)]">Когда</div>
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${daysInMonth}, minmax(0, 1fr))` }}>
        {Array.from({ length: daysInMonth }, (_, i) => {
          const n = perDay.get(i + 1) ?? 0
          const future = today != null && i + 1 > today
          return (
            <div
              key={i}
              title={n ? `${i + 1}: ×${n}` : `${i + 1}`}
              className="rounded-[2px]"
              style={{
                height: 18,
                background: n === 0
                  ? 'rgba(255, 255, 255, 0.06)'
                  : `rgb(var(--accent-rgb) / ${n > 1 ? 1 : 0.6})`,
                opacity: future ? 0.3 : 1,
              }}
            />
          )
        })}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-white/35">
        <span>1</span><span>{daysInMonth}</span>
      </div>
    </div>
  )
}

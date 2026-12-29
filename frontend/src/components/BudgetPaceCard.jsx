import { SlidersHorizontal } from 'lucide-react'
import { useDisplay } from '../context/DisplayContext'
import { usePreference } from '../lib/preferences'
import { computeBudgetPace } from '../utils/budgetPace'
import { cn } from '@/lib/utils'
import MoneyAmount from './MoneyAmount'

export default function BudgetPaceCard({ spentRub, now, onSettings, className }) {
  const budgetRub = usePreference('monthlyBudget')
  const { hidden } = useDisplay()
  const pace = computeBudgetPace({ budgetRub, spentRub, now })
  if (!pace) return null

  const { spentRatio, elapsedRatio, dailyAllowanceRub, overRub, status } = pace
  const color = status === 'over' ? 'var(--danger)' : status === 'watch' ? 'var(--warning)' : 'var(--qg-accent)'
  return (
    <section aria-label="Темп трат" className={cn('qg-glass-card px-4 py-3.5 text-[var(--qg-primary)]', className)}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[14px] font-semibold text-[var(--qg-secondary)]">Ориентир на месяц</h2>
        {onSettings && (
          <button type="button" aria-label="Настроить ориентир на месяц" onClick={onSettings}
            className="-my-2 -mr-2 grid h-10 w-10 place-items-center rounded-full text-[var(--qg-accent)] hover:bg-white/[0.06] focus-visible:outline focus-visible:outline-2">
            <SlidersHorizontal aria-hidden="true" size={17} />
          </button>
        )}
      </div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5 text-[13px] text-[var(--qg-secondary)]">
        <span className="sr-only">Потрачено</span>
        <MoneyAmount rub={spentRub} className="text-[20px] font-bold tracking-tight text-[var(--qg-primary)]" />
        <span>из <MoneyAmount rub={budgetRub} /></span>
      </div>
      {!hidden && (
        <>
          <div className="relative my-3 h-1.5 rounded-full bg-white/10" role="progressbar"
            aria-label="Доля потраченного" aria-valuenow={Math.min(100, Math.round(spentRatio * 100))}
            aria-valuetext={Math.round(spentRatio * 100) + '% ориентира, прошло ' + Math.round(elapsedRatio * 100) + '% месяца'}>
            <div className="h-full rounded-full" style={{ width: Math.min(100, spentRatio * 100) + '%', background: color }} />
            <span className="absolute -top-1 h-3.5 w-0.5 -translate-x-1/2 rounded bg-[var(--qg-primary)] ring-2 ring-[var(--qg-surface)]"
              style={{ left: elapsedRatio * 100 + '%' }} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[12px] font-semibold">
            <span style={{ color }}>
              {overRub > 0 ? <>Сверх ориентира <MoneyAmount rub={overRub} /></>
                : <>Можно ~<MoneyAmount rub={dailyAllowanceRub} /> / день</>}
            </span>
            <span className="flex items-center gap-1.5 text-[var(--qg-quiet)]">
              <span aria-hidden="true" className="h-2.5 w-0.5 rounded bg-[var(--qg-primary)]" />
              Прошло {Math.round(elapsedRatio * 100)}%
            </span>
          </div>
        </>
      )}
    </section>
  )
}

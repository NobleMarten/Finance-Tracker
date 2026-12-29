import { haptic } from '../lib/haptics'
import { useMemo, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { todayInput, yesterdayInput } from '../utils/date'
import DateChip from './DateChip'
import { parseAmount } from '../utils/expenseAmount'
import { pickTitleSuggestions } from '../utils/titleSuggestions'
import ExpenseForm from './ExpenseForm'
import { cn } from '@/lib/utils'

/** Body of the «Новый расход» sheet / dialog. */
export default function AddExpense({
  onAdd, onClose, initialDate, initialAmount, initialDesc,
  repeatSuggestion = null, transactions = [], desktop = false,
}) {
  // initialAmount / initialDesc prefill the form for «Повторить» on the home screen.
  const [amt, setAmt] = useState(() => (initialAmount > 0 ? String(initialAmount) : ''))
  const [desc, setDesc] = useState(initialDesc ?? '')
  const [date, setDate] = useState(() => initialDate ?? todayInput())
  const [busy, setBusy] = useState(false)

  const today = todayInput()
  const yesterday = yesterdayInput()
  const backdated = date !== today
  const isYesterday = date === yesterday

  const amount = parseAmount(amt)
  const ready = amount !== null

  const titleChips = useMemo(
    () => pickTitleSuggestions(transactions, desc, 4),
    [transactions, desc],
  )
  // Keep the existing suggestion strip's height even when the query has no matches.
  const hasSuggestions = useMemo(() => transactions.some(t => t.description?.trim()), [transactions])
  const descKey = desc.trim().toLowerCase()

  const submit = async () => {
    if (!ready || busy) return
    setBusy(true)
    try {
      await onAdd({ amount, description: desc, date })
      haptic('success')
      setAmt('')
      setDesc('')
      setDate(today)
    } catch (e) {
      console.error('add failed:', e)
    } finally {
      setBusy(false)
    }
  }

  const applyRepeat = () => {
    if (!repeatSuggestion || busy) return
    haptic()
    setAmt(String(repeatSuggestion.amount))
    setDesc(repeatSuggestion.description || '')
  }

  return (
    <ExpenseForm
      desktop={desktop}
      hideCaret
      title="Новый расход"
      amt={amt}
      onAmount={setAmt}
      desc={desc}
      onDesc={setDesc}
      ready={ready}
      busy={busy}
      onSubmit={submit}
      onClose={onClose}
      submitLabel="Добавить расход"
      suggestions={compact => hasSuggestions && (
        <div
          role="group"
          aria-hidden={!titleChips.length}
          aria-label="Частые названия"
          className={cn(
            'flex items-center gap-1.5 overflow-x-auto no-scrollbar',
            compact ? 'mt-2 h-[30px]' : 'mt-2.5 h-[34px]',
          )}
        >
          {titleChips.map(title => {
            const active = title.toLowerCase() === descKey
            return (
              <button
                key={title}
                type="button"
                aria-pressed={active}
                style={{ touchAction: 'manipulation' }}
                onClick={() => {
                  if (busy) return
                  haptic()
                  setDesc(active ? '' : title)
                }}
                className={cn(
                  'shrink-0 rounded-full font-semibold tracking-[-0.01em] transition-colors active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]',
                  compact ? 'h-[30px] px-2.5 text-[12.5px]' : 'h-[34px] px-3 text-[13px]',
                  active
                    ? 'border border-[var(--qg-accent)]/45 bg-[var(--qg-dateBg)] text-[var(--qg-dateText)]'
                    : 'border border-white/[0.07] bg-white/[0.043] text-[var(--qg-secondary)] hover:bg-white/[0.08] hover:text-[var(--qg-primary)]',
                )}
              >
                {title}
              </button>
            )
          })}
        </div>
      )}
      dateChip={compact => (
        <DateChip
          compact={compact}
          value={date}
          onChange={setDate}
          changed={backdated}
          onReset={() => setDate(today)}
          extraChips={
            <>
              <button
                type="button"
                onClick={() => setDate(isYesterday ? today : yesterday)}
                aria-pressed={isYesterday}
                className={cn(
                  'h-[42px] rounded-[16px] px-3.5 text-[14px] font-semibold tracking-[-0.01em] transition-colors active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]',
                  isYesterday
                    ? 'border border-[var(--qg-accent)]/45 bg-[var(--qg-dateBg)] text-[var(--qg-dateText)]'
                    : 'bg-white/[0.043] text-[var(--qg-secondary)] hover:bg-white/[0.08] hover:text-[var(--qg-primary)]',
                )}
              >
                Вчера
              </button>

              {repeatSuggestion && (
                <button
                  type="button"
                  onClick={applyRepeat}
                  className="flex h-[42px] items-center gap-1.5 rounded-[16px] bg-white/[0.043] px-3.5 text-[14px] font-semibold tracking-[-0.01em] text-[var(--qg-secondary)] transition-colors hover:bg-white/[0.08] hover:text-[var(--qg-primary)] active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
                >
                  <RotateCcw className="h-[15px] w-[15px] shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>Повторить</span>
                </button>
              )}
            </>
          }
        />
      )}
    />
  )
}

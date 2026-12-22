import { useEffect, useId, useRef, useState } from 'react'
import { fmtShort } from '../utils/format'
import { MAX_AMOUNT, parseAmount } from '../utils/expenseAmount'
import Numpad from './Numpad'
import { Button } from './ui/button'
import { cn } from '@/lib/utils'

export default function ExpenseForm({
  title, headerExtra, amt, onAmount, desc, onDesc, dateChip,
  ready, busy, onSubmit, submitLabel, desktop = false,
}) {
  const descriptionRef = useRef(null)
  const [typing, setTyping] = useState(false)
  const [editing, setEditing] = useState(false)
  const errorId = useId()
  const amount = parseAmount(amt)
  const error = amt && amount === null
    ? /^\d+$/.test(amt) && Number(amt) > MAX_AMOUNT
      ? 'Максимум ' + fmtShort(MAX_AMOUNT) + ' ₽'
      : 'Введите целое число рублей больше нуля'
    : ''
  // Keep the native caret and selection while typing. Never strip a decimal
  // separator from invalid input, which would turn 12,5 into 125.
  const text = editing || !amount ? amt : fmtShort(amount)
  const size = text.length > 11 ? 28 : text.length > 8 ? 34 : 44

  // Some mobile keyboards dismiss without blurring the input. Observe only
  // the return to full height, leaving viewport panning and zoom to Safari.
  useEffect(() => {
    if (!typing || desktop) return
    const viewport = window.visualViewport
    let covered = false
    const check = () => {
      if (!viewport || viewport.scale !== 1) return
      const gap = window.innerHeight - viewport.height
      if (gap > 120) covered = true
      if (covered && gap < 50) descriptionRef.current?.blur()
    }
    const hide = () => {
      if (document.hidden) descriptionRef.current?.blur()
    }
    check()
    viewport?.addEventListener('resize', check)
    document.addEventListener('visibilitychange', hide)
    return () => {
      viewport?.removeEventListener('resize', check)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [typing, desktop])

  const press = (key) => {
    if (busy) return
    navigator.vibrate?.(10)
    if (key === 'C') onAmount('')
    else if (key === '←') onAmount(amt.slice(0, -1))
    else onAmount(amt === '0' ? key : amt + key)
  }

  return (
    <div className="min-h-0 overflow-y-auto overscroll-contain">
      <div className={cn('flex flex-col px-5 pb-5', desktop ? 'pt-6' : 'pt-3')}>
        <div className={cn('flex min-h-8 flex-wrap items-center justify-between gap-2', desktop && 'pr-10')}>
          <h2 className="text-[18px] font-bold tracking-tight">{title}</h2>
          {headerExtra}
        </div>

        <label className="mt-4 block text-center">
          <span className="block text-[12px] font-semibold text-muted-foreground">Сумма в рублях</span>
          <span className="mt-1 flex items-center justify-center gap-1.5 font-semibold leading-tight tracking-[-0.03em] tabular-nums" style={{ fontSize: size }}>
            <input
              data-expense-amount=""
              type="text"
              inputMode="none"
              autoComplete="off"
              value={text}
              placeholder="0"
              readOnly={busy}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
              onFocus={() => setEditing(true)}
              onBlur={() => setEditing(false)}
              onChange={e => onAmount(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  if (ready && !busy) onSubmit()
                }
              }}
              className="min-w-0 rounded-md bg-transparent text-center placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              style={{ caretColor: desktop ? undefined : 'transparent', width: (Math.max(1, text.length) + 0.25) + 'ch' }}
            />
            <span aria-hidden="true" className="text-muted-foreground">₽</span>
          </span>
        </label>
        {error && <p id={errorId} role="alert" className="mt-1 text-center text-sm font-medium text-red-800">{error}</p>}

        <div className="relative mt-4">
          <input
            ref={descriptionRef}
            value={desc}
            onChange={e => onDesc(e.target.value)}
            onFocus={() => setTyping(!desktop)}
            onBlur={() => setTyping(false)}
            onKeyDown={e => {
              if (!desktop && e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur()
            }}
            enterKeyHint="done"
            placeholder="На что? (необязательно)"
            aria-label="Описание"
            className={cn('h-12 w-full rounded-xl bg-card px-4 text-base font-medium shadow-soft outline-none ring-1 ring-black/[0.03] placeholder:font-normal placeholder:text-muted-foreground focus:ring-2 focus:ring-primary', typing && 'pr-20')}
          />
          {typing && (
            <button type="button" className="absolute inset-y-0 right-0 px-3 text-sm font-semibold text-primary"
              onPointerDown={e => e.preventDefault()} onClick={() => descriptionRef.current?.blur()}>
              Готово
            </button>
          )}
        </div>

        {dateChip}

        <div className={cn('mt-4', typing && 'invisible')} inert={typing ? '' : undefined}>
          <Numpad onPress={press} />
        </div>

        <Button
          type="button"
          size="lg"
          onClick={onSubmit}
          disabled={!ready || busy}
          className="mt-4 h-[52px] w-full rounded-2xl text-[15px]"
        >
          {busy ? <span className="animate-spin-btn" /> : submitLabel}
        </Button>
        {desktop && (
          <p className="mt-3 text-center text-[11px] text-muted-foreground">
            Цифры можно вводить с клавиатуры · Enter — сохранить · Backspace — стереть
          </p>
        )}
      </div>
    </div>
  )
}

import { useEffect, useId, useRef, useState } from 'react'
import { fmtShort } from '../utils/format'
import { MAX_AMOUNT, parseAmount } from '../utils/expenseAmount'
import Numpad from './Numpad'
import { Button } from './ui/button'
import { cn } from '@/lib/utils'

export default function ExpenseForm({
  title, headerExtra, amt, onAmount, desc, onDesc, dateChip,
  ready, busy, onSubmit, submitLabel, desktop = false, hideCaret = false,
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
  // Keep the native selection while typing. Never strip a decimal
  // separator from invalid input, which would turn 12,5 into 125.
  const text = editing || !amount ? amt : fmtShort(amount)
  const size = text.length > 11 ? 28 : text.length > 8 ? 34 : 44

  useKeyboardOverlay(descriptionRef, desktop)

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
              style={{ caretColor: hideCaret || !desktop ? 'transparent' : undefined, width: (Math.max(1, text.length) + 0.25) + 'ch' }}
            />
            <span aria-hidden="true" className="text-muted-foreground">₽</span>
          </span>
        </label>
        {error && <p id={errorId} role="alert" className="mt-1 text-center text-sm font-medium text-red-800">{error}</p>}

        <div className="relative mt-4">
          <input
            ref={descriptionRef}
            style={{ caretColor: hideCaret ? 'transparent' : undefined }}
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

// Keep the sheet anchored to its original screen position while the browser
// pans the visual viewport or shrinks the layout viewport for the keyboard.
// Leave transform to Vaul so dragging and dismissal still work.
function useKeyboardOverlay(descriptionRef, desktop) {
  useEffect(() => {
    const input = descriptionRef.current
    const sheet = input?.closest('[data-vaul-drawer]')
    const viewport = window.visualViewport
    if (desktop || !sheet || !viewport) return

    let anchor
    let releaseTimer
    const release = () => {
      clearTimeout(releaseTimer)
      if (!anchor) return
      anchor = null
      for (const property of ['top', 'bottom', 'max-height']) sheet.style.removeProperty(property)
    }
    const focus = () => {
      clearTimeout(releaseTimer)
      if (anchor || viewport.scale !== 1) return
      const top = sheet.offsetTop - viewport.offsetTop
      anchor = {
        top, height: viewport.height, width: window.innerWidth,
        fieldBottom: input.getBoundingClientRect().bottom - viewport.offsetTop,
        covered: false,
      }
      sheet.style.maxHeight = sheet.offsetHeight + 'px'
      sheet.style.bottom = 'auto'
      sheet.style.top = top + viewport.offsetTop + 'px'
    }
    const update = () => {
      if (!anchor) return
      if (viewport.scale !== 1 || window.innerWidth !== anchor.width) return release()
      const lost = anchor.height - viewport.height
      if (lost > 120) anchor.covered = true
      if (anchor.covered && lost < 50 && viewport.offsetTop < 1) {
        release()
        input.blur()
        return
      }
      // On very short screens only lift enough to expose the active field.
      const overlap = Math.max(0, anchor.fieldBottom + 8 - viewport.height)
      sheet.style.top = anchor.top + viewport.offsetTop - overlap + 'px'
    }
    const blur = () => {
      // Blur can precede the viewport's return animation.
      if (anchor?.covered) releaseTimer = setTimeout(release, 600)
      else release()
    }
    const hide = () => {
      if (document.hidden) {
        input.blur()
        release()
      }
    }
    input.addEventListener('focus', focus)
    input.addEventListener('blur', blur)
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    document.addEventListener('visibilitychange', hide)
    return () => {
      release()
      input.removeEventListener('focus', focus)
      input.removeEventListener('blur', blur)
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [descriptionRef, desktop])
}

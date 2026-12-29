import { haptic } from '../lib/haptics'
import { useEffect, useId, useRef, useState } from 'react'
import { AlignLeft, X } from 'lucide-react'
import { fmtShort } from '../utils/format'
import { MAX_AMOUNT, parseAmount } from '../utils/expenseAmount'
import { getCategoryMeta } from '../utils/categoryIcon'
import { CategoryTile } from './TxRow'
import Numpad from './Numpad'
import { cn } from '@/lib/utils'

/**
 * QuietGlass expense form (matches `addExpense` in QuietGlass/index.elyx).
 * Preserves `useKeyboardOverlay`, `hideCaret`, `data-expense-amount`, and
 * accessible labels required for mobile iOS PWA ergonomics and E2E tests.
 */
export default function ExpenseForm({
  title, headerExtra, amt, onAmount, desc, onDesc, suggestions = null, dateChip,
  ready, busy, onSubmit, onClose, submitLabel, desktop = false, hideCaret = false,
}) {
  const descriptionRef = useRef(null)
  // Choose density before iOS changes the viewport for the keyboard.
  const [compact] = useState(() => !desktop && window.innerHeight < 680)
  const [typing, setTyping] = useState(false)
  const [editing, setEditing] = useState(false)
  const errorId = useId()
  const amount = parseAmount(amt)
  const category = getCategoryMeta(desc)
  const error = amt && amount === null
    ? /^\d+$/.test(amt) && Number(amt) > MAX_AMOUNT
      ? 'Максимум ' + fmtShort(MAX_AMOUNT) + ' ₽'
      : 'Введите целое число рублей больше нуля'
    : ''
  // Keep the native selection while typing. Never strip a decimal
  // separator from invalid input, which would turn 12,5 into 125.
  const text = editing || !amount ? amt : fmtShort(amount)
  const size = text.length > 11 ? 30 : text.length > 8 ? 38 : compact ? 40 : 50

  useKeyboardOverlay(descriptionRef, desktop)

  const press = (key) => {
    if (busy) return
    haptic()
    if (key === 'C') onAmount('')
    else if (key === '←') onAmount(amt.slice(0, -1))
    else onAmount(amt === '0' ? key : amt + key)
  }

  return (
    <div className="min-h-0 overflow-y-auto overscroll-contain">
      <div className={cn('flex flex-col px-5 pb-5', desktop ? 'pt-6' : compact ? 'pt-1 pb-2' : 'pt-2.5')}>
        {/* Header */}
        <div className={cn('flex min-h-[38px] items-center justify-between gap-2', desktop && 'pr-10')}>
          <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[var(--qg-primary)]">{title}</h2>
          <div className="flex items-center gap-2">
            {headerExtra}
            {!desktop && onClose && (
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

        {/* Centered Amount */}
        <label className={cn('block text-center', !compact && 'mt-2')}>
          <span className="sr-only">Сумма в рублях</span>
          <span
            className="flex items-baseline justify-center gap-1.5 font-bold leading-[1.12] tracking-[-0.05em] tabular-nums text-[var(--qg-primary)]"
            style={{ fontSize: size }}
          >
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
              className="min-w-0 rounded-md bg-transparent text-center text-[var(--qg-primary)] placeholder:text-white/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
              style={{
                caretColor: hideCaret || !desktop ? 'transparent' : undefined,
                width: (Math.max(1, text.length) + 0.3) + 'ch',
              }}
            />
            <span
              aria-hidden="true"
              className="font-bold"
              style={{ fontSize: Math.round(size * 0.78), color: 'var(--qg-currency)' }}
            >
              ₽
            </span>
          </span>
        </label>
        {error && (
          <p id={errorId} role="alert" className="mt-1.5 text-center text-[13px] font-medium text-[var(--danger)]">
            {error}
          </p>
        )}

        {/* Description input (`purpose`) */}
        <div className={cn(
          'relative flex items-center rounded-[16px] border border-white/[0.08] bg-white/[0.043] transition-colors focus-within:border-[var(--qg-accent)]/60',
          compact ? 'mt-2 h-11' : 'mt-4 h-[52px]',
        )}>
          <span aria-hidden="true" className="pointer-events-none ml-3.5 grid h-5 w-5 shrink-0 place-content-center text-[var(--qg-secondary)]">
            {category.key === 'neutral'
              ? <AlignLeft size={20} strokeWidth={1.9} />
              : <CategoryTile meta={category} size={30} rounded={10} iconSize={18} />}
          </span>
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
            className={cn(
              'h-full min-w-0 flex-1 bg-transparent pl-3 text-[16px] font-medium tracking-[-0.01em] text-[var(--qg-primary)] outline-none placeholder:font-normal placeholder:text-[var(--qg-quiet)]/75',
              typing ? 'pr-20' : desc ? 'pr-11' : 'pr-4',
            )}
          />
          {typing ? (
            <button
              type="button"
              className="absolute inset-y-0 right-0 px-3.5 text-[14px] font-semibold text-[var(--qg-accent)]"
              onPointerDown={e => e.preventDefault()}
              onClick={() => descriptionRef.current?.blur()}
            >
              Готово
            </button>
          ) : desc ? (
            <button
              type="button"
              onClick={() => onDesc('')}
              aria-label="Очистить описание"
              className="absolute right-1.5 flex h-9 w-9 items-center justify-center rounded-full text-[var(--qg-quiet)] transition-colors hover:bg-white/[0.08] hover:text-[var(--qg-primary)]"
            >
              <X className="h-4 w-4" strokeWidth={2.2} />
            </button>
          ) : null}
        </div>

        {/* Keep the controls in layout while the native keyboard covers them.
            The same save button remains reachable directly below the input. */}
        <div className={cn('relative', typing && (compact ? 'pb-[54px]' : 'pb-[70px]'))}>
          <div className={cn('flow-root', typing && 'invisible')} inert={typing ? '' : undefined}>
            {typeof suggestions === 'function' ? suggestions(compact) : suggestions}
            {typeof dateChip === 'function' ? dateChip(compact) : dateChip}
            <Numpad compact={compact} className={compact ? 'mt-2' : 'mt-4'} onPress={press} />
          </div>
          <button
            type="button"
            onPointerDown={typing ? event => event.preventDefault() : undefined}
            onClick={onSubmit}
            disabled={!ready || busy}
            className={cn(
              'qg-action-btn flex w-full items-center justify-center text-[17px] font-semibold tracking-[-0.01em] transition-[filter,transform,opacity] duration-150 hover:enabled:brightness-110 active:scale-[0.985] disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]',
              typing ? 'absolute inset-x-0 top-2 h-11' : compact ? 'mt-2 h-[46px]' : 'mt-4 h-[54px]',
            )}
          >
            {busy ? <span className="animate-spin-btn" /> : submitLabel}
          </button>
        </div>

        {desktop && (
          <p className="mt-3 text-center text-[11px] text-[var(--qg-quiet)]">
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
      // offsetTop rounds fractional CSS pixels. Keep the drawer's exact position
      // when switching from bottom anchoring to top anchoring on focus.
      const bounds = sheet.getBoundingClientRect()
      const top = bounds.top - viewport.offsetTop
      anchor = {
        top, height: viewport.height, width: window.innerWidth,
        fieldBottom: input.getBoundingClientRect().bottom - viewport.offsetTop,
        covered: false,
      }
      sheet.style.maxHeight = bounds.height + 'px'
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
      // On very short screens only lift enough to expose the field, its 8px gap and the 44px save button.
      const overlap = Math.max(0, anchor.fieldBottom + 60 - viewport.height)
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

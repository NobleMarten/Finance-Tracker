import { ChevronDown, Vibrate, X, Hash } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { useDisplay } from '../context/DisplayContext'
import { MAX_AMOUNT, parseAmount } from '../utils/expenseAmount'
import { fmtShort } from '../utils/format'
import { useIsDesktop } from '../hooks/useMediaQuery'
import { usePrefersReducedMotion } from '../hooks/useReducedMotion'
import { ACTIONS, chooseAction, setPreference, usePreference } from '../lib/preferences'
import { haptic, supportsHaptics } from '../lib/haptics'
import ResponsiveSheet from './ResponsiveSheet'
import ThemePicker from './ThemePicker'

function Choices({ label, options, value, field }) {
  return (
    <div role="group" aria-label={label} className="mt-4">
      <div className="mb-2 text-[13px] font-semibold text-[var(--qg-secondary)]">{label}</div>
      <div className="flex rounded-2xl border border-white/10 bg-white/[0.035] p-1">
        {options.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={id === value}
            className="min-h-10 flex-1 rounded-xl text-[13px] font-semibold text-[var(--qg-secondary)] transition-colors aria-pressed:bg-[var(--accent-soft)] aria-pressed:text-[var(--qg-accent)]"
            onClick={() => { setPreference(field, id); haptic() }}>
            {name}
          </button>
        ))}
      </div>
    </div>
  )
}

function Toggle({ icon: Icon, label, checked, field, note, disabled }) {
  return (
    <button type="button" role="switch" aria-label={label} aria-checked={checked && !disabled}
      disabled={disabled} onClick={() => { setPreference(field, !checked); haptic() }}
      className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
      <Icon aria-hidden="true" size={19} className="shrink-0 text-[var(--qg-accent)]" />
      <span className="flex-1 text-[14px] font-semibold">
        {label}
        {note && <span className="mt-0.5 block text-[12px] font-medium text-[var(--qg-quiet)]">{note}</span>}
      </span>
      <span aria-hidden="true" className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 ${checked && !disabled ? 'bg-[var(--qg-accent)]' : 'bg-white/15'}`}>
        <span className={`h-5 w-5 rounded-full transition-transform ${checked && !disabled ? 'translate-x-5 bg-[var(--qg-base)]' : 'bg-white'}`} />
      </span>
    </button>
  )
}

function BudgetSetting({ value, showBudget }) {
  const { hidden } = useDisplay()
  const section = useRef(null)
  useEffect(() => {
    if (!showBudget) return
    // Reveal the controls without summoning the phone's numeric keyboard.
    const frame = requestAnimationFrame(() => {
      section.current?.focus({ preventScroll: true })
      section.current?.scrollIntoView({ block: 'center' })
    })
    return () => cancelAnimationFrame(frame)
  }, [showBudget])
  const [draft, setDraft] = useState(null)
  const errorId = useId()
  const invalid = Boolean(draft && !parseAmount(draft))
  const choose = next => {
    setDraft(null)
    setPreference('monthlyBudget', next)
    haptic()
  }
  return (
    <div ref={section} tabIndex={-1} className="mt-4 rounded-2xl focus-visible:outline-[var(--qg-accent)]">
      <label className="block text-[13px] font-semibold text-[var(--qg-secondary)]">
        Ориентир на месяц
        <span className="mt-2 flex items-center rounded-2xl border border-white/10 bg-white/[0.035] px-3.5 focus-within:border-[var(--qg-accent)]">
          <input
            type="text" inputMode="numeric" autoComplete="off" data-vaul-no-drag=""
            aria-label="Ориентир на месяц в рублях" placeholder="Не задан"
            aria-invalid={invalid} aria-describedby={invalid ? errorId : undefined}
            className="h-11 min-w-0 flex-1 bg-transparent text-[16px] tabular-nums text-[var(--qg-primary)] outline-none placeholder:text-[var(--qg-quiet)]"
            value={draft ?? (value ? hidden ? '••••' : fmtShort(value) : '')}
            onFocus={() => setDraft(value ? String(value) : '')}
            onBlur={() => setDraft(null)}
            onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }}
            onChange={event => {
              const text = event.target.value.replace(/[ \u00a0\u202f]/g, '')
              setDraft(text)
              const amount = parseAmount(text)
              if (!text || amount) setPreference('monthlyBudget', amount)
            }}
          />
          <span aria-hidden="true">RUB</span>
        </span>
      </label>
      {invalid && <p id={errorId} role="alert" className="mt-1 text-[12px] text-[var(--danger)]">
        Введите целое число от 1 до {fmtShort(MAX_AMOUNT)}
      </p>}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {[30000, 50000, 80000].map(amount => (
          <button key={amount} type="button" aria-pressed={!hidden && value === amount}
            onClick={() => choose(amount)}
            className="min-h-10 flex-1 whitespace-nowrap rounded-xl bg-white/[0.06] px-2 text-[12px] font-semibold tabular-nums text-[var(--qg-secondary)] aria-pressed:bg-[var(--accent-soft)] aria-pressed:text-[var(--qg-accent)]">
            {fmtShort(amount)}
          </button>
        ))}
        {value && <button type="button" onClick={() => choose(null)}
          className="min-h-10 rounded-xl px-1 text-[12px] font-semibold text-[var(--qg-accent)]">Сбросить</button>}
      </div>
    </div>
  )
}

function Options({ showBudget }) {
  const prefs = usePreference()
  const desktop = useIsDesktop()
  const reduced = usePrefersReducedMotion()
  const canVibrate = supportsHaptics()
  return (
    <div className="min-h-0 overflow-y-auto overscroll-contain px-5 pb-6 max-[359px]:px-4">
      <ThemePicker />
      <Choices field="compact" label="Список операций" value={prefs.compact}
        options={[[false, 'Свободно'], [true, 'Компактно']]} />
      <div className="mt-5 divide-y divide-white/10 rounded-[20px] border border-white/10 bg-white/[0.035] px-3.5">
        <Toggle icon={Hash} label="Анимация сумм" field="animate" checked={prefs.animate}
          disabled={reduced} note={reduced ? 'В системе включено уменьшение движения' : null} />
        <Toggle icon={Vibrate} label="Тактильная отдача" field="haptics" checked={prefs.haptics}
          disabled={!canVibrate} note={!canVibrate ? 'Браузер не поддерживает вибрацию кнопок' : null} />
      </div>
      <h3 className="mt-6 text-[17px] font-bold">Главный экран</h3>
      <BudgetSetting value={prefs.monthlyBudget} showBudget={showBudget} />
      <Choices field="period" label="Период по умолчанию" value={prefs.period}
        options={[['day', 'Сегодня'], ['week', 'Неделя'], ['month', 'Месяц']]} />
      <Choices field="recent" label="Последние операции" value={prefs.recent ?? (desktop ? 10 : 8)}
        options={[3, 5, 8, 10].map(n => [n, n])} />
      <h3 className="mt-6 text-[17px] font-bold">Быстрые действия</h3>
      <p className="mt-1 text-[12px] leading-relaxed text-[var(--qg-secondary)]">
        Выберите действие для каждой позиции. Занятые кнопки поменяются местами.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {prefs.actions.map((action, index) => (
          <label key={index} className="relative flex min-w-0 items-center rounded-2xl border border-white/10 bg-white/[0.04]">
            <span aria-hidden="true" className="pointer-events-none absolute left-2.5 text-[12px] font-bold text-[var(--qg-accent)]">{index + 1}</span>
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 truncate pl-7 pr-5 text-[14px] font-semibold max-[359px]:pl-6 max-[359px]:text-[12px]">{ACTIONS[action]}</span>
            <select aria-label={`Действие ${index + 1}`} value={action} data-vaul-no-drag=""
              className="h-12 w-full cursor-pointer appearance-none rounded-2xl bg-transparent text-[16px] text-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)] [&>option]:text-black [&>option]:bg-white"
              onChange={event => { chooseAction(index, event.target.value); haptic() }}>
              {Object.entries(ACTIONS).map(([id, label]) => (
                <option key={id} value={id} disabled={action === 'add' && !prefs.actions.includes(id)}>{label}</option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" size={14} className="pointer-events-none absolute right-1.5 text-[var(--qg-quiet)]" />
          </label>
        ))}
      </div>
      <p className="mt-5 text-center text-[12px] text-[var(--qg-quiet)]">Настройки сохраняются на этом устройстве</p>
    </div>
  )
}

export default function SettingsSheet({ open, onOpenChange, showBudget }) {
  const desktop = useIsDesktop()
  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title="Внешний вид и поведение"
      sheetClassName="max-h-[90dvh]" dialogClassName="max-w-[440px]">
      <div className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-white/10 pl-5 pr-2 lg:min-h-16 lg:pr-16">
        <h2 className="text-[18px] font-bold tracking-tight max-[359px]:text-[16px]">Внешний вид и поведение</h2>
        {!desktop && <button type="button" aria-label="Закрыть" onClick={() => onOpenChange(false)}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[var(--qg-secondary)]">
          <X className="h-8 w-8 rounded-full bg-white/[0.07] p-1.5" />
        </button>}
      </div>
      <Options showBudget={showBudget} />
    </ResponsiveSheet>
  )
}

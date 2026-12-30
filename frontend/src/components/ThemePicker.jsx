import { useState } from 'react'
import { Check } from 'lucide-react'
import { THEMES, getTheme, applyTheme } from '@/lib/theme'
import { cn } from '@/lib/utils'

export default function ThemePicker() {
  const [current, setCurrent] = useState(getTheme)
  const pick = (id) => { applyTheme(id); setCurrent(id) }

  return (
    <div className="mt-6">
      <div className="mb-2.5 px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--qg-quiet)]">
        Тема
      </div>
      <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Тема оформления">
        {THEMES.map(({ id, label, swatch }) => {
          const active = current === id
          return (
            <label key={id} className="group flex min-w-0 cursor-pointer flex-col items-center gap-1.5">
              <input
                type="radio"
                name="theme"
                className="peer sr-only"
                value={id}
                checked={active}
                onChange={() => pick(id)}
              />
              <span
                className={cn(
                  'relative flex h-[58px] w-full items-center justify-center rounded-[18px] transition-[box-shadow,transform] duration-200 group-active:scale-95 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--qg-accent)]',
                  active
                    ? 'ring-2 ring-[var(--qg-accent)] ring-offset-2 ring-offset-[var(--qg-base)]'
                    : 'border border-white/[0.12]',
                )}
                style={{ background: swatch }}
              >
                {active && (
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#12101a] shadow-sm">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} />
                  </span>
                )}
              </span>
              <span
                className={cn(
                  'text-[12px] font-semibold max-[359px]:text-[11px]',
                  active ? 'text-[var(--qg-primary)]' : 'text-[var(--qg-quiet)]',
                )}
              >
                {label}
              </span>
            </label>
          )
        })}
      </div>
    </div>
  )
}

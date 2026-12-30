import { haptic } from '../lib/haptics'
import { House, Clock3, ChartNoAxesColumn } from 'lucide-react'
import { cn } from '@/lib/utils'

const ITEMS = [
  { screen: 0, label: 'Главная', Icon: House },
  { screen: 1, label: 'История', Icon: Clock3 },
  { screen: 3, label: 'Статистика', Icon: ChartNoAxesColumn },
]

/**
 * QuietGlass floating 3-tab dock: Главная · История · Статистика.
 * Sits above the iOS home indicator via safe-area.
 * `touchAction: 'manipulation'` keeps single-tap switching instant on iOS.
 */
export default function BottomNav({ screen, onNavigate }) {
  return (
    <nav
      aria-label="Основная навигация"
      className="qg-dock relative z-40 flex shrink-0 justify-center px-4"
      style={{ touchAction: 'manipulation' }}
    >
      <div className="qg-nav-dock pointer-events-auto flex h-[66px] w-full max-w-[338px] items-center p-[5px]">
        {ITEMS.map(({ screen: target, label, Icon }) => {
          const active = screen === target
          return (
            <button
              key={target}
              type="button"
              onClick={() => {
                if (!active) haptic()
                onNavigate(target)
              }}
              aria-label={label}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex h-[54px] flex-1 border border-transparent flex-col items-center justify-center gap-[3px] rounded-[26px] transition-colors duration-150 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]',
                active ? 'text-[var(--qg-primary)]' : 'text-[var(--qg-secondary)] hover:text-[var(--qg-primary)]',
              )}
            >
              <Icon
                className="h-[22px] w-[22px]"
                strokeWidth={active ? 2.1 : 1.9}
                style={{ color: active ? 'var(--qg-accent)' : 'currentColor' }}
              />
              <span className="text-[11.5px] font-semibold leading-none tracking-[-0.01em]">{label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}

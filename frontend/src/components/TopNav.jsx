import { Plus, Settings } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'

const NAV = [
  { screen: 0, label: 'Главная' },
  { screen: 1, label: 'История' },
  { screen: 3, label: 'Статистика' },
]

/** Desktop QuietGlass top bar (solid dark translucent bar without backdrop-filter blur). */
export default function TopNav({ screen, onNavigate, onAdd, onOpenProfile, onOpenSettings }) {
  const { user } = useAuth()
  const initial = user?.email?.trim()[0]?.toUpperCase() ?? '?'

  return (
    <header
      className="sticky top-0 z-30 border-b border-white/[0.08]"
      style={{ background: 'rgb(var(--qg-base-rgb) / 0.96)' }}
    >
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center gap-8 px-6">
        <button
          type="button"
          onClick={() => onNavigate(0)}
          className="flex items-center gap-2.5 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
        >
          <span className="qg-disc-primary flex h-9 w-9 items-center justify-center rounded-[12px] text-[15px] font-bold text-white">
            ₽
          </span>
          <span className="text-[15px] font-bold tracking-tight text-[var(--qg-primary)]">Finance</span>
        </button>

        <nav className="flex items-center gap-1" aria-label="Основная навигация">
          {NAV.map(({ screen: s, label }) => {
            const active = screen === s
            return (
              <button
                key={s}
                type="button"
                onClick={() => onNavigate(s)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'h-9 rounded-full px-4 text-[13px] font-semibold transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]',
                  active
                    ? 'border border-white/[0.12] bg-white/[0.1] text-[var(--qg-primary)]'
                    : 'text-[var(--qg-secondary)] hover:bg-white/[0.05] hover:text-[var(--qg-primary)]',
                )}
              >
                {label}
              </button>
            )
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <button
            type="button"
            onClick={onAdd}
            className="qg-action-btn flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-[filter,transform] hover:brightness-110 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.4} /> Добавить
          </button>
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Профиль"
            title={user?.email}
            className="qg-profile-btn flex h-9 w-9 items-center justify-center rounded-full text-[13px] font-bold text-[var(--qg-primary)] transition-transform active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
          >
            {initial}
          </button>
          <button type="button" aria-label="Настройки" onClick={onOpenSettings}
            className="qg-profile-btn grid h-9 w-9 place-items-center rounded-full text-[var(--qg-primary)] active:scale-95">
            <Settings size={19} />
          </button>
        </div>
      </div>
    </header>
  )
}

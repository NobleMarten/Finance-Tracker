import { Download, KeyRound, LogOut, ChevronRight, RefreshCw, X } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useIsDesktop } from '@/hooks/useMediaQuery'
import ResponsiveSheet from './ResponsiveSheet'

/** Profile: account summary, manual refresh, API tokens, sign out. */
export default function ProfileSheet({ open, onOpenChange, onOpenTokens, onRefresh, onExport, exporting }) {
  const { user, logout } = useAuth()
  const isDesktop = useIsDesktop()
  const email = user?.email ?? ''
  const initial = email.trim()[0]?.toUpperCase() ?? '?'

  return (
    <ResponsiveSheet open={open} onOpenChange={onOpenChange} title="Профиль" dialogClassName="max-w-sm">
      <div className="min-h-0 overflow-y-auto px-5 pb-6 pt-3 lg:pt-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <span
              className="qg-disc-primary flex h-13 w-13 h-[52px] w-[52px] flex-shrink-0 items-center justify-center rounded-[18px] text-[20px] font-bold text-white"
            >
              {initial}
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--qg-quiet)]">
                Аккаунт
              </div>
              <div className="truncate text-[15px] font-semibold text-[var(--qg-primary)]" title={email}>
                {email || '—'}
              </div>
            </div>
          </div>

          {!isDesktop && (
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Закрыть"
              className="-mr-1.5 flex h-[44px] w-[44px] flex-shrink-0 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
            >
              <span className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-white/[0.055] text-[var(--qg-secondary)] active:scale-90">
                <X className="h-[18px] w-[18px]" strokeWidth={2.1} />
              </span>
            </button>
          )}
        </div>

        <div className="qg-glass-card mt-5 overflow-hidden">
          {onRefresh && (
            <>
              <Row
                icon={<RefreshCw className="h-[18px] w-[18px]" />}
                label="Обновить данные"
                onClick={() => { onOpenChange(false); onRefresh() }}
              />
              <div className="mx-4 h-px" style={{ background: 'var(--qg-divider)' }} />
            </>
          )}
          <Row
            icon={<Download className="h-[18px] w-[18px]" />}
            label={exporting ? 'Готовим CSV…' : 'Скачать CSV'}
            busy={exporting}
            onClick={onExport}
          />
          <div className="mx-4 h-px" style={{ background: 'var(--qg-divider)' }} />
          <Row
            icon={<KeyRound className="h-[18px] w-[18px]" />}
            label="API-токены"
            onClick={() => { onOpenChange(false); onOpenTokens?.() }}
          />
          <div className="mx-4 h-px" style={{ background: 'var(--qg-divider)' }} />
          <Row
            icon={<LogOut className="h-[18px] w-[18px]" />}
            label="Выйти"
            danger
            onClick={() => { onOpenChange(false); logout() }}
          />
        </div>
      </div>
    </ResponsiveSheet>
  )
}

function Row({ icon, label, onClick, busy, danger = false }) {
  return (
    <button
      type="button"
      disabled={busy}
      aria-busy={busy}
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.05] active:bg-white/[0.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--qg-accent)]"
    >
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-[12px] ${
          danger
            ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
            : 'bg-white/[0.07] text-[var(--qg-accent)]'
        }`}
      >
        {icon}
      </span>
      <span
        className={`flex-1 text-[14px] font-semibold ${
          danger ? 'text-[var(--danger)]' : 'text-[var(--qg-primary)]'
        }`}
      >
        {label}
      </span>
      {!danger && <ChevronRight className="h-4 w-4 text-[var(--qg-quiet)]" />}
    </button>
  )
}

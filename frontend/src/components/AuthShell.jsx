/**
 * QuietGlass dark frame for login / register / password reset (zero blur).
 */
export default function AuthShell({ children }) {
  return (
    <div className="qg-atmosphere flex min-h-[100dvh] flex-col items-center justify-center px-5 py-8">
      <div className="w-full max-w-[420px]">
        <div
          className="mb-7 flex items-center gap-3.5 px-1"
          style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
          <span className="qg-disc-primary flex h-11 w-11 items-center justify-center rounded-[15px] text-[18px] font-bold text-white">
            ₽
          </span>
          <div>
            <div className="text-[18px] font-bold tracking-[-0.02em] text-[var(--qg-primary)]">Finance</div>
            <div className="text-[12px] font-medium text-[var(--qg-secondary)]">Учёт расходов</div>
          </div>
        </div>

        <div className="qg-glass-card px-6 pb-8 pt-7 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.7)] sm:px-8 sm:py-9">
          {children}
        </div>
      </div>
    </div>
  )
}

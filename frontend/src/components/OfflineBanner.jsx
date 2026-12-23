/**
 * Полоса «данные могут быть устаревшими» в тёмной палитре QuietGlass.
 */
export default function OfflineBanner({ message, onRetry, desktop = false }) {
  if (!message) return null

  return (
    <div
      className={`flex flex-shrink-0 items-center gap-3 animate-fade-in ${
        desktop ? 'mx-auto mt-4 w-[calc(100%-48px)] max-w-[976px] px-4 py-2.5' : 'mx-[19px] mt-3 px-3.5 py-2.5'
      }`}
      role="status"
      style={{
        background: 'var(--warning-soft)',
        border: '1px solid var(--warning-border)',
        borderRadius: 16,
      }}
    >
      <svg
        width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--warning)"
        strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"
        className="flex-shrink-0"
      >
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>

      <div className="min-w-0 flex-1">
        <div className="text-[12px] font-semibold" style={{ color: 'var(--warning)' }}>
          {message}
        </div>
        <div className="mt-0.5 text-[11px] text-[var(--qg-secondary)]">
          Показаны сохранённые данные — они могут быть устаревшими.
        </div>
      </div>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="flex-shrink-0 rounded-[10px] px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors hover:bg-white/[0.06] active:scale-95"
          style={{
            border: '1px solid var(--warning-border)',
            color: 'var(--warning)',
          }}
        >
          Ещё раз
        </button>
      )}
    </div>
  )
}

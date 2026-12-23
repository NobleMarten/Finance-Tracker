import { ArrowDown, LoaderCircle } from 'lucide-react'
import { Button } from './ui/button'

/**
 * Quiet pagination footer: renders nothing when the list is already complete,
 * avoiding raw internal row counters. Shows only errors and a deliberate
 * load-more pill when older pages exist.
 */
export default function TransactionPagination({
  hasMore, ready, refreshing, loadingMore, error, onLoadMore, hint = null,
}) {
  if (!ready || (!hasMore && !error)) return null
  return (
    <div className="my-4 flex flex-col items-center gap-2.5 px-3 text-center">
      {hasMore && hint && (
        <p className="text-[12px] leading-relaxed text-[var(--qg-quiet)]" role="status" aria-live="polite">
          {hint}
        </p>
      )}
      {error && <p role="alert" className="max-w-md text-[13px] text-[var(--danger)]">{error}</p>}
      {hasMore && (
        <Button
          type="button"
          variant="outline"
          className="h-10 rounded-full px-5 text-[13px]"
          disabled={refreshing || loadingMore}
          onClick={onLoadMore}
          aria-busy={loadingMore}
        >
          {loadingMore ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : <ArrowDown aria-hidden="true" />}
          {loadingMore ? 'Загружаем…' : error ? 'Повторить загрузку' : 'Показать ещё'}
        </Button>
      )}
    </div>
  )
}

import { useEffect, useRef } from 'react'
import { LoaderCircle } from 'lucide-react'
import { Button } from './ui/button'

/**
 * Automatic infinite-scroll sentinel powered by IntersectionObserver.
 * Pre-fetches the next cursor page 280px before the user hits the bottom of
 * the active scroll container. Pauses auto-loading on errors so a failing
 * request never loops, exposing a manual retry button instead.
 */
export default function TransactionPagination({
  hasMore, ready, refreshing = false, loadingMore = false, error = null, onLoadMore, hint = null,
}) {
  const sentinelRef = useRef(null)
  const loadMoreRef = useRef(onLoadMore)
  loadMoreRef.current = onLoadMore

  useEffect(() => {
    if (!ready || !hasMore || refreshing || loadingMore || error) return
    const node = sentinelRef.current
    if (!node || typeof IntersectionObserver === 'undefined') return

    const root = node.closest('.overflow-y-auto') || null
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(entry => entry.isIntersecting)) {
          observer.disconnect()
          loadMoreRef.current?.()
        }
      },
      { root, rootMargin: '0px 0px 280px 0px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [ready, hasMore, refreshing, loadingMore, error])

  if (!ready || (!hasMore && !error)) return null

  return (
    <div
      ref={sentinelRef}
      data-pagination-sentinel=""
      className="my-4 flex flex-col items-center gap-2.5 px-3 text-center"
    >
      {hasMore && hint && (
        <p className="text-[12px] leading-relaxed text-[var(--qg-quiet)]" role="status" aria-live="polite">
          {hint}
        </p>
      )}
      {error && (
        <>
          <p role="alert" className="max-w-md text-[13px] text-[var(--danger)]">{error}</p>
          {hasMore && (
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-full px-5 text-[13px]"
              disabled={refreshing || loadingMore}
              onClick={onLoadMore}
              aria-busy={loadingMore}
            >
              Повторить загрузку
            </Button>
          )}
        </>
      )}
      {!error && loadingMore && (
        <div
          role="status"
          aria-live="polite"
          className="flex h-9 items-center gap-2 text-[12px] font-medium text-[var(--qg-quiet)]"
        >
          <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin text-[var(--qg-accent)]" />
          <span>Загружаем ещё…</span>
        </div>
      )}
      {!error && !loadingMore && hasMore && (
        <button
          type="button"
          disabled={refreshing}
          onClick={onLoadMore}
          className="rounded-full px-4 py-1.5 text-[12px] font-semibold text-[var(--qg-quiet)] transition-colors hover:bg-white/[0.05] hover:text-[var(--qg-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)] disabled:opacity-40"
        >
          Показать ещё
        </button>
      )}
    </div>
  )
}

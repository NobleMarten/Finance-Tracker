import { haptic } from '../lib/haptics'
import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, KeyRound, X } from 'lucide-react'
import { tokensApi } from '../api/api'
import { useIsDesktop } from '@/hooks/useMediaQuery'
import { Button } from './ui/button'
import { Skeleton } from './ui/skeleton'

function relative(iso) {
  if (!iso) return 'не использовался'
  const diff = Date.now() - new Date(iso).getTime()
  const min = Math.round(diff / 60000)
  if (min < 2) return 'только что'
  if (min < 60) return `${min} мин назад`
  const hours = Math.round(min / 60)
  if (hours < 24) return `${hours} ч назад`
  const days = Math.round(hours / 24)
  return days === 1 ? 'вчера' : `${days} дн. назад`
}

function shortDate(iso) {
  return new Date(iso).toLocaleDateString('ru-RU', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

/** Управление персональными API-токенами в стиле QuietGlass. */
export default function ApiTokens({ onClose }) {
  const isDesktop = useIsDesktop()
  const [tokens, setTokens] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [name, setName] = useState('')
  const [creating, setCreating] = useState(false)
  const [fresh, setFresh] = useState(null)
  const [copied, setCopied] = useState(false)

  const load = useCallback(async () => {
    try {
      setError(null)
      const data = await tokensApi.list()
      setTokens(data?.items ?? [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const create = async () => {
    const trimmed = name.trim()
    if (!trimmed || creating) return
    setCreating(true)
    try {
      setError(null)
      const created = await tokensApi.create(trimmed)
      setFresh(created)
      setCopied(false)
      setName('')
      await load()
    } catch (e) {
      setError(e.message)
    } finally {
      setCreating(false)
    }
  }

  const revoke = async (id) => {
    try {
      setError(null)
      await tokensApi.revoke(id)
      setFresh(f => (f && f.id === id ? null : f))
      await load()
    } catch (e) {
      setError(e.message)
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(fresh.token)
      setCopied(true)
      haptic('success')
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-5 pb-3 pt-3 lg:pr-14 lg:pt-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[20px] font-bold tracking-[-0.02em] text-[var(--qg-primary)]">API-токены</h2>
          {!isDesktop && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть"
              className="-mr-1.5 flex h-[44px] w-[44px] items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
            >
              <span className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-white/[0.055] text-[var(--qg-secondary)] active:scale-90">
                <X className="h-[18px] w-[18px]" strokeWidth={2.1} />
              </span>
            </button>
          )}
        </div>
        <p className="mt-1 text-[13px] leading-relaxed text-[var(--qg-secondary)]">
          Для добавления трат из «Быстрых команд» iOS без входа. Токен действует от вашего
          имени — отзовите его, если устройство потеряно.
        </p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6">
        {/* Create */}
        <div className="qg-glass-card mb-4 p-4">
          <div className="mb-2 text-[12px] font-semibold text-[var(--qg-quiet)]">Новый токен</div>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') create() }}
            placeholder="Для какого устройства?"
            aria-label="Название токена"
            maxLength={100}
            className="auth-input mb-3 h-11 w-full rounded-[14px] px-3.5 text-[16px] lg:text-[14px] font-medium"
          />
          <Button onClick={create} disabled={!name.trim() || creating} className="w-full">
            {creating ? <span className="animate-spin-btn" /> : 'Создать токен'}
          </Button>
        </div>

        {/* Plaintext — показывается ровно один раз */}
        {fresh && (
          <div className="qg-stats-card mb-4 p-4 text-white animate-scale-in">
            <div className="mb-1 text-[14px] font-bold text-[var(--qg-primary)]">Скопируйте сейчас</div>
            <p className="mb-3 text-[12px] leading-relaxed text-[var(--qg-secondary)]">
              Токен показывается один раз. Он хранится в виде хеша — прочитать его снова
              не сможет никто, включая сервер.
            </p>
            <div className="mb-3 break-all rounded-[12px] border border-white/[0.12] bg-black/30 px-3 py-2.5 font-mono text-[12px] text-[var(--qg-primary)]">
              {fresh.token}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={copy}
                className="flex h-10 flex-1 items-center justify-center gap-2 rounded-[12px] bg-white text-[13px] font-semibold text-[#111018] transition-transform active:scale-[0.98]"
              >
                {copied ? <><Check className="h-4 w-4" /> Скопировано</> : <><Copy className="h-4 w-4" /> Копировать</>}
              </button>
              <button
                type="button"
                onClick={() => setFresh(null)}
                className="h-10 rounded-[12px] border border-white/20 px-4 text-[13px] font-semibold text-[var(--qg-primary)] transition-colors hover:bg-white/10"
              >
                Готово
              </button>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-[14px] border border-[var(--danger-border)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-[13px] font-medium text-[var(--danger)]"
          >
            {error}
          </div>
        )}

        {/* List */}
        <div className="mb-2 px-1 text-[12px] font-semibold text-[var(--qg-quiet)]">Ваши токены</div>
        <div className="qg-glass-card px-4">
          {loading ? (
            [0, 1].map(i => (
              <div key={i} className="flex items-center gap-3 py-3.5">
                <Skeleton className="h-9 w-9" />
                <div className="flex-1"><Skeleton className="h-3.5 w-32" /><Skeleton className="mt-2 h-3 w-44" /></div>
              </div>
            ))
          ) : tokens.length === 0 ? (
            <div className="flex flex-col items-center py-8 text-center">
              <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-[14px] bg-white/[0.06] text-[var(--qg-accent)]">
                <KeyRound className="h-5 w-5" />
              </span>
              <p className="text-[14px] font-semibold text-[var(--qg-primary)]">Токенов пока нет</p>
              <p className="mt-0.5 text-[12px] text-[var(--qg-quiet)]">Создайте первый выше</p>
            </div>
          ) : (
            tokens.map((t, i) => {
              const revoked = Boolean(t.revoked_at)
              return (
                <div
                  key={t.token_id}
                  className="flex items-center gap-3 py-3.5"
                  style={{ borderTop: i > 0 ? '1px solid var(--qg-divider)' : 'none' }}
                >
                  <span
                    className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-[12px] ${
                      revoked ? 'bg-white/[0.04] text-white/25' : 'bg-white/[0.07] text-[var(--qg-accent)]'
                    }`}
                  >
                    <KeyRound className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`truncate text-[14px] font-semibold ${
                          revoked ? 'text-white/35 line-through' : 'text-[var(--qg-primary)]'
                        }`}
                      >
                        {t.name}
                      </span>
                      {revoked && (
                        <span className="flex-shrink-0 rounded-full bg-[var(--danger-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--danger)]">
                          отозван
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[12px] text-[var(--qg-quiet)]">
                      создан {shortDate(t.created_at)} · {relative(t.last_used_at)}
                    </div>
                  </div>
                  {!revoked && (
                    <Button variant="destructive" size="sm" className="h-8 rounded-full px-3 text-[12px]" onClick={() => revoke(t.token_id)}>
                      Отозвать
                    </Button>
                  )}
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}

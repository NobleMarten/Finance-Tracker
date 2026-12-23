import { useState } from 'react'
import { Link } from 'react-router-dom'
import AuthShell from '../components/AuthShell'
import { authApi } from '../api/api'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const onSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setPending(true)
    try {
      await authApi.requestPasswordReset(email)
      setDone(true)
    } catch (err) {
      setError(err?.message || 'Не удалось отправить запрос')
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthShell>
      <div className="mb-6">
        <h1 className="text-[24px] font-bold tracking-[-0.02em] text-[var(--qg-primary)]">
          Сброс пароля
        </h1>
        <p className="mt-3 text-left text-sm leading-relaxed text-[var(--qg-secondary)]">
          Пароль <span className="text-[var(--qg-primary)]">никогда не отправляют</span> письмом — это небезопасно.
          После настройки почты на сервере сюда добавится отправка{' '}
          <span className="text-[var(--qg-primary)]">одноразовой ссылки</span> для установки нового пароля.
        </p>
      </div>

      {done ? (
        <div
          className="rounded-[14px] border border-[var(--success)]/30 bg-[var(--success-soft)] px-4 py-3 text-sm leading-relaxed text-[var(--success)]"
          role="status"
        >
          Запрос принят. Когда почта будет подключена, на указанный email придёт письмо со ссылкой для
          сброса пароля. Сейчас запрос только записывается в журнал сервера (режим разработки).
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5">
          {error && (
            <div
              className="rounded-[14px] border border-[var(--danger-border)] bg-[var(--danger-soft)] px-4 py-3 text-sm font-medium text-[var(--danger)]"
              role="alert"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="forgot-email" className="mb-2 block text-[13px] font-semibold text-[var(--qg-secondary)]">
              Email аккаунта
            </label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="auth-input w-full rounded-[14px] px-4 py-3.5 text-[15px]"
              placeholder="you@example.com"
            />
          </div>

          <button
            type="submit"
            disabled={pending}
            className="qg-action-btn h-[54px] w-full text-[15px] font-semibold transition-[filter,transform,opacity] hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? 'Отправка…' : 'Отправить ссылку (когда будет готово)'}
          </button>
        </form>
      )}

      <p className="mt-7 text-center text-sm text-[var(--qg-quiet)]">
        <Link to="/login" className="font-semibold text-[var(--qg-accent)] transition hover:underline">
          ← Назад ко входу
        </Link>
      </p>
    </AuthShell>
  )
}

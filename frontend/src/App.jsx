import { useRef, useState } from 'react'
import { useTransactions } from './hooks/useTransactions'
import { useIsDesktop } from './hooks/useMediaQuery'
import Dashboard from './components/Dashboard'
import History from './components/History'
import AddExpense from './components/AddExpense'
import EditExpense from './components/EditExpense'
import Stats from './components/Stats'
import BottomNav from './components/BottomNav'
import TopNav from './components/TopNav'
import ProfileSheet from './components/ProfileSheet'
import ResponsiveSheet from './components/ResponsiveSheet'
import Toast from './components/Toast'
import OfflineBanner from './components/OfflineBanner'
import ApiTokens from './components/ApiTokens'
import { fmtRub } from './utils/format'
import { useAuth } from './context/AuthContext'
import { useReports } from './hooks/useReports'
import { dayLabel, todayInput } from './utils/date'

export default function App() {
  const [screen, setScreen] = useState(0)
  const {
    transactions, loading, error, add, update, remove, refresh,
    nextCursor, hasMore, historyReady, refreshing, loadingMore, moreError, loadMore, summaryRevision,
  } = useTransactions()
  const { user } = useAuth()
  const reports = useReports(user, summaryRevision)
  const pagination = {
    count: transactions.length, hasMore, ready: historyReady,
    refreshing, loadingMore, error: moreError, onLoadMore: loadMore,
  }
  const [toast, setToast] = useState(null)
  const [editingExpense, setEditingExpense] = useState(null)
  // The add form is a sheet over whatever screen you are on, so a successful
  // add leaves you exactly where you started (e.g. on History's day view).
  const [addOpen, setAddOpen] = useState(false)
  // Pre-selected day for the add form, set when you open it from a day view.
  const [addDate, setAddDate] = useState(null)
  // { amount, description } to start the form from — set by «Повторить».
  const [addPrefill, setAddPrefill] = useState(null)
  // Bumped on every open so the form starts clean each time.
  const [addKey, setAddKey] = useState(0)
  // The edit sheet animates out after editingExpense is cleared; keep the last
  // expense around so its body has something to render during the exit.
  const lastEdited = useRef(null)
  if (editingExpense) lastEdited.current = editingExpense
  // Lifted out of History so the selected period survives screen switches
  // (History unmounts while another screen is shown).
  const [historyView, setHistoryView] = useState({ seg: 0, offset: 0 })
  const [tokensOpen, setTokensOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  // The status bar is translucent: once content scrolls under it, a shade in
  // the header colour fades in so the white clock stays readable over the sheet.
  const [scrolled, setScrolled] = useState(false)
  const isDesktop = useIsDesktop()

  const showToast = (msg) => {
    setToast(null)
    setTimeout(() => setToast(msg), 10)
  }

  /** `date` is `YYYY-MM-DD`; omitted means today. `prefill` is { amount, description }. */
  const openAdd = (date = null, prefill = null) => {
    // Guards: callers wired straight to onClick would hand us the click event.
    setAddDate(typeof date === 'string' ? date : null)
    setAddPrefill(prefill && typeof prefill.amount === 'number' ? prefill : null)
    setAddKey(k => k + 1)
    setAddOpen(true)
  }

  const navigate = (next) => {
    if (next === 2) { openAdd(); return }
    setScrolled(false)
    setScreen(next)
  }

  // Let the profile sheet finish closing before the tokens sheet slides up.
  const openTokens = () => setTimeout(() => setTokensOpen(true), 220)

  const handleAdd = async (data) => {
    try {
      await add(data)
    } catch (e) {
      // Surface the reason (e.g. a rejected date) instead of failing silently,
      // then rethrow so AddExpense keeps the form filled for a retry.
      showToast({ text: e.message, tone: 'error' })
      throw e
    }
    const when = data.date && data.date !== todayInput() ? ` · ${dayLabel(data.date)}` : ''
    showToast(`+${fmtRub(data.amount)} добавлено${when}`)
    setAddOpen(false)
  }

  const handleUpdate = async (id, data) => {
    try {
      await update(id, data)
    } catch (e) {
      showToast({ text: e.message, tone: 'error' })
      throw e
    }
    showToast('Трата изменена')
    setEditingExpense(null)
  }

  const handleDelete = async (id) => {
    await remove(id)
    showToast('Трата удалена')
    // Экран редактирования мог быть открыт на этой же трате — закрываем,
    // иначе он останется висеть над списком, где её уже нет.
    setEditingExpense(cur => (cur && cur.id === id ? null : cur))
    // EditExpense различает успех и отказ по возвращённому значению, а не по
    // брошенному исключению. Без явного true его ветка успеха недостижима,
    // и подтверждающая вибрация после удаления не срабатывает.
    return true
  }

  // The two shells share every handler above and every screen below; they differ
  // only in chrome and in how much width each screen is handed.
  const screens = (
    <>
      {screen === 0 && (
        <Dashboard
          key={reports.calendar}
          transactions={transactions}
          pagination={pagination}
          reports={reports}
          onEdit={setEditingExpense}
          onRefresh={refresh}
          onNavigate={navigate}
          onAdd={openAdd}
          onOpenProfile={() => setProfileOpen(true)}
          desktop={isDesktop}
        />
      )}
      {screen === 1 && (
        <History
          key={reports.calendar}
          summaryRevision={summaryRevision}
          transactions={transactions}
          pagination={pagination}
          nextCursor={nextCursor}
          loading={loading}
          onDelete={handleDelete}
          onEdit={setEditingExpense}
          onRefresh={refresh}
          onAddExpense={(date) => openAdd(date)}
          view={historyView}
          onViewChange={setHistoryView}
          desktop={isDesktop}
        />
      )}
      {screen === 3 && (
        <Stats
          key={reports.calendar}
          reports={reports}
          onRefresh={refresh}
          onAddExpense={openAdd}
          summaryRevision={summaryRevision}
          onEdit={setEditingExpense}
          desktop={isDesktop}
        />
      )}
    </>
  )

  const overlays = (
    <>
      <ProfileSheet
        open={profileOpen}
        onOpenChange={setProfileOpen}
        onOpenTokens={openTokens}
      />
      <ResponsiveSheet
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Новый расход"
        dialogClassName="max-w-[420px]"
      >
        <AddExpense
          key={addKey}
          onAdd={handleAdd}
          initialDate={addDate}
          initialAmount={addPrefill?.amount}
          initialDesc={addPrefill?.description}
          desktop={isDesktop}
        />
      </ResponsiveSheet>

      <ResponsiveSheet
        open={Boolean(editingExpense)}
        onOpenChange={(o) => { if (!o) setEditingExpense(null) }}
        title="Изменить расход"
        dialogClassName="max-w-[420px]"
      >
        {lastEdited.current && (
          <EditExpense
            key={lastEdited.current.id}
            expense={lastEdited.current}
            onUpdate={handleUpdate}
            onDelete={handleDelete}
            desktop={isDesktop}
          />
        )}
      </ResponsiveSheet>

      <ResponsiveSheet
        open={tokensOpen}
        onOpenChange={setTokensOpen}
        title="API-токены"
        dialogClassName="max-w-[520px] h-[min(680px,86vh)]"
        sheetClassName="h-[88dvh]"
      >
        <ApiTokens />
      </ResponsiveSheet>
    </>
  )

  if (isDesktop) {
    return (
      <div className="fixed inset-0 flex flex-col overflow-y-auto bg-background">
        <TopNav
          screen={screen}
          onNavigate={navigate}
          onAdd={openAdd}
          onOpenProfile={() => setProfileOpen(true)}
        />
        <OfflineBanner message={error} onRetry={refresh} desktop />
        <main className="flex-1 min-h-0 flex flex-col">
          <div key={screen} className="flex-1 flex flex-col min-h-0">
            {screens}
          </div>
        </main>

        {overlays}
        {toast && <Toast message={toast} onClose={() => setToast(null)} desktop />}
      </div>
    )
  }

  return (
    // Header colour behind the top half: while a screen fades in, the top of the
    // screen keeps the status-bar colour instead of flashing the light page
    // background.
    <div
      className="app-frame flex justify-center overflow-hidden"
      style={{ background: 'linear-gradient(to bottom, var(--mesh-top) 0%, var(--mesh-top) 45%, var(--bg-base) 45%)' }}
    >
      {/* No safe-area padding here: every header runs under the status bar and
          every scroll area pads its own bottom, so nothing paints the page
          background into the insets. */}
      <div className="w-full h-full max-w-md flex flex-col relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-30 transition-opacity duration-200"
          style={{ height: 'env(safe-area-inset-top)', background: 'var(--mesh-top)', opacity: scrolled ? 1 : 0 }}
        />
        <div
          className="flex-1 flex flex-col min-h-0"
          // Scroll events don't bubble, but the capture phase sees every
          // screen's scroller without each one wiring a callback. The shade
          // turns on only once the light sheet reaches the clock — until then
          // the gradient header itself is under it.
          onScrollCapture={(e) => {
            const header = e.target.querySelector?.('.mesh')
            const limit = header ? header.offsetHeight - 80 : 8
            setScrolled(e.target.scrollTop > limit)
          }}
        >
          <OfflineBanner message={error} onRetry={refresh} />
          <div key={screen} className="flex-1 flex flex-col min-h-0">
            {screens}
          </div>
        </div>
        <BottomNav screen={screen} onNavigate={navigate} onAdd={() => openAdd()} />

        {overlays}
      </div>

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </div>
  )
}

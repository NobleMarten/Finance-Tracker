import { usePreference } from './lib/preferences'
import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from './api/api'
import { buildExpensesCsv, fetchAllExpensesForExport } from './utils/csvExport'
import { plural } from './utils/plural'
import { useTransactions } from './hooks/useTransactions'
import { useIsDesktop } from './hooks/useMediaQuery'
import Dashboard from './components/Dashboard'
import History from './components/History'
import AddExpense from './components/AddExpense'
import EditExpense from './components/EditExpense'
import Stats from './components/Stats'
import BottomNav from './components/BottomNav'
import TopNav from './components/TopNav'
import SettingsSheet from './components/SettingsSheet'
import ProfileSheet from './components/ProfileSheet'
import ResponsiveSheet from './components/ResponsiveSheet'
import Toast from './components/Toast'
import OfflineBanner from './components/OfflineBanner'
import ApiTokens from './components/ApiTokens'
import { useAuth } from './context/AuthContext'
import { DisplayProvider } from './context/DisplayContext'
import { useReports } from './hooks/useReports'
import { dayLabel, todayInput } from './utils/date'
import { repeatPick } from './utils/repeatPick'

export default function App() {
  const compact = usePreference('compact')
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
  const [addOpen, setAddOpen] = useState(false)
  const [addDate, setAddDate] = useState(null)
  const [addPrefill, setAddPrefill] = useState(null)
  const [addKey, setAddKey] = useState(0)
  const lastEdited = useRef(null)
  if (editingExpense) lastEdited.current = editingExpense
  // History period selection persists across tab switches.
  const [historyView, setHistoryView] = useState({ seg: 0, offset: 0 })
  const [historySearchSeq, setHistorySearchSeq] = useState(0)
  const [tokensOpen, setTokensOpen] = useState(false)
  const [settingsSection, setSettingsSection] = useState(null)
  const [profileOpen, setProfileOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const exportRequest = useRef(null)
  useEffect(() => () => exportRequest.current?.abort(), [])
  const [scrolled, setScrolled] = useState(false)
  const isDesktop = useIsDesktop()

  const repeatSuggestion = useMemo(() => {
    const sorted = [...transactions].sort((a, b) => b.ts - a.ts)
    return repeatPick(sorted)
  }, [transactions])

  const showToast = (msg) => {
    setToast(null)
    setTimeout(() => setToast(msg), 10)
  }

  /** `date` is `YYYY-MM-DD`; omitted means today. `prefill` is { amount, description }. */
  const openAdd = (date = null, prefill = null) => {
    setAddDate(typeof date === 'string' ? date : null)
    setAddPrefill(prefill && typeof prefill.amount === 'number' ? prefill : null)
    setAddKey(k => k + 1)
    setAddOpen(true)
  }

  const navigate = (next) => {
    if (next === 2) { openAdd(); return }
    setScrolled(false)
    setHistorySearchSeq(0)
    setScreen(next)
  }

  const openHistorySearch = () => {
    setScrolled(false)
    setHistorySearchSeq(s => s + 1)
    setScreen(1)
  }

  const handleManualRefresh = async () => {
    const refreshed = await refresh()
    if (refreshed) showToast('Данные обновлены')
  }

  const exportExpenses = async () => {
    if (exportRequest.current) return
    const controller = new AbortController()
    exportRequest.current = controller
    setExporting(true)
    try {
      const expenses = await fetchAllExpensesForExport(options =>
        api.getTransactions({ ...options, signal: controller.signal }))
      if (controller.signal.aborted) return
      const count = expenses.length
      if (!count) {
        showToast('Пока нет трат для экспорта')
        return
      }
      const file = new Blob([buildExpensesCsv(expenses)], { type: 'text/csv;charset=utf-8' })
      const link = document.createElement('a')
      link.download = `finance-tracker-${todayInput()}.csv`
      link.href = URL.createObjectURL(file)
      try {
        link.click()
      } finally {
        setTimeout(() => URL.revokeObjectURL(link.href), 1000)
      }
      showToast(`Экспортировано ${count} ${plural(count, 'трата', 'траты', 'трат')}`)
    } catch {
      if (!controller.signal.aborted) showToast({ text: 'Не удалось скачать CSV', tone: 'error' })
    } finally {
      exportRequest.current = null
      setExporting(false)
      // The profile is a modal portal above the app's toast layer.
      setProfileOpen(false)
    }
  }

  // Let the profile sheet finish closing before the tokens sheet slides up.
  const openTokens = () => setTimeout(() => setTokensOpen(true), 220)

  const handleAdd = async (data) => {
    try {
      await add(data)
    } catch (e) {
      showToast({ text: e.message, tone: 'error' })
      throw e
    }
    const when = data.date && data.date !== todayInput() ? ` · ${dayLabel(data.date)}` : ''
    showToast(`Расход добавлен${when}`)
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

  const handleRestoreDeleted = async (snapshot) => {
    try {
      await add({
        amount: snapshot.amount,
        description: snapshot.description ?? '',
        spentAt: snapshot.spent_at ?? snapshot.ts?.toISOString(),
      })
      showToast('Трата восстановлена')
    } catch (e) {
      showToast({ text: e.message, tone: 'error' })
    }
  }

  const handleDelete = async (id) => {
    const target = transactions.find(t => t.id === id)
      ?? (lastEdited.current?.id === id ? lastEdited.current : null)
    try {
      await remove(id)
    } catch (e) {
      showToast({ text: e.message, tone: 'error' })
      return false
    }
    setEditingExpense(cur => (cur && cur.id === id ? null : cur))
    showToast(target ? {
      text: 'Трата удалена',
      duration: 5000,
      actionLabel: 'Отменить',
      onAction: () => handleRestoreDeleted(target),
    } : 'Трата удалена')
    return true
  }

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
          onOpenSearch={openHistorySearch}
          onAdd={openAdd}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenSettings={setSettingsSection}
          desktop={isDesktop}
        />
      )}
      {screen === 1 && (
        <History
          reports={reports}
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
          searchFocusSeq={historySearchSeq}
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
      <SettingsSheet open={settingsSection !== null} showBudget={settingsSection === 'budget'}
        onOpenChange={open => setSettingsSection(open ? 'general' : null)} />
      <ProfileSheet
        open={profileOpen}
        onOpenChange={setProfileOpen}
        onOpenTokens={openTokens}
        onExport={exportExpenses}
        exporting={exporting}
        onRefresh={handleManualRefresh}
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
          onClose={() => setAddOpen(false)}
          initialDate={addDate}
          initialAmount={addPrefill?.amount}
          initialDesc={addPrefill?.description}
          repeatSuggestion={repeatSuggestion}
          transactions={transactions}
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
            onClose={() => setEditingExpense(null)}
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
        <ApiTokens onClose={() => setTokensOpen(false)} />
      </ResponsiveSheet>
    </>
  )

  return (
    <DisplayProvider reports={reports}>
      {isDesktop ? (
        <div data-compact={compact} className="qg-atmosphere fixed inset-0 flex flex-col overflow-y-auto">
          <TopNav
            screen={screen}
            onNavigate={navigate}
            onAdd={() => openAdd()}
            onOpenProfile={() => setProfileOpen(true)}
            onOpenSettings={() => setSettingsSection('general')}
          />
          <OfflineBanner message={error} onRetry={refresh} desktop />
          <main className="flex flex-1 min-h-0 flex-col">
            <div key={screen} className="flex flex-1 min-h-0 flex-col">
              {screens}
            </div>
          </main>

          {overlays}
          {toast && <Toast message={toast} onClose={() => setToast(null)} desktop />}
        </div>
      ) : (
        <div
          className="app-frame flex justify-center overflow-hidden"
          style={{ background: 'var(--qg-base)' }}
        >
          <div data-compact={compact} className="qg-atmosphere relative flex h-full w-full max-w-md flex-col overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 z-30 transition-opacity duration-200"
              style={{ height: 'env(safe-area-inset-top)', background: 'var(--qg-base)', opacity: scrolled ? 0.94 : 0 }}
            />
            <div
              className="flex min-h-0 flex-1 flex-col"
              onScrollCapture={(e) => {
                setScrolled(e.target.scrollTop > 18)
              }}
            >
              <OfflineBanner message={error} onRetry={refresh} />
              <div key={screen} className="flex min-h-0 flex-1 flex-col">
                {screens}
              </div>
            </div>
            <BottomNav screen={screen} onNavigate={navigate} />

            {overlays}
          </div>

          {toast && <Toast message={toast} onClose={() => setToast(null)} />}
        </div>
      )}
    </DisplayProvider>
  )
}

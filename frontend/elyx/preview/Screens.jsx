import Dashboard from '../../src/components/Dashboard'
import History from '../../src/components/History'
import Stats from '../../src/components/Stats'
import TopNav from '../../src/components/TopNav'
import BottomNav from '../../src/components/BottomNav'
import { DisplayProvider } from '../../src/context/DisplayContext'
import { useReports } from '../../src/hooks/useReports'
import { transactions } from './data'

const pagination = { ready: true, hasMore: false, count: transactions.length }
const noop = () => {}

export function Screen({ screen, desktop, draft }) {
  const reports = useReports('preview', 0)
  const common = {
    desktop,
    transactions,
    pagination,
    reports,
    summaryRevision: 0,
    onOpenProfile: noop,
    onAdd: noop,
    onAddExpense: noop,
    onNavigate: noop,
    onOpenSearch: noop,
  }
  const layout = desktop ? 'ft-desktop' : 'ft-mobile'
  return (
    <DisplayProvider reports={reports}>
      <div
        className={`ft-preview qg-atmosphere ${draft ? 'ft-draft' : ''} ${layout} ft-screen-${screen} relative flex flex-col overflow-hidden`}
        style={{ height: '100vh', ...draft }}
      >
        {desktop && <TopNav screen={screen} onNavigate={noop} onAdd={noop} onOpenProfile={noop} />}
        {screen === 0 && <Dashboard {...common} />}
        {screen === 1 && <History {...common} view={{ seg: 1, offset: 0 }} />}
        {screen === 3 && <Stats desktop={desktop} reports={reports} summaryRevision={0} />}
        {!desktop && <BottomNav screen={screen} onNavigate={noop} />}
      </div>
    </DisplayProvider>
  )
}

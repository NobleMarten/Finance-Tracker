import Dashboard from '../../src/components/Dashboard'
import History from '../../src/components/History'
import Stats from '../../src/components/Stats'
import TopNav from '../../src/components/TopNav'
import BottomNav from '../../src/components/BottomNav'
import { transactions } from './data'

const pagination = { ready: true, hasMore: false, count: transactions.length }
const noop = () => {}

export function Screen({ screen, desktop, draft }) {
  const common = { desktop, transactions, pagination, onOpenProfile: noop, onAddExpense: noop }
  const layout = desktop ? 'ft-desktop' : 'ft-mobile'
  return (
    <div className={`ft-preview ${draft ? 'ft-draft' : ''} ${layout} ft-screen-${screen} relative flex flex-col overflow-hidden bg-background`} style={{ height: '100vh', ...draft }}>
      {desktop && <TopNav screen={screen} />}
      {screen === 0 && <Dashboard {...common} />}
      {screen === 1 && <History {...common} view={{ seg: 0, offset: 0 }} />}
      {screen === 3 && <Stats desktop={desktop} />}
      {!desktop && <BottomNav screen={screen} />}
    </div>
  )
}

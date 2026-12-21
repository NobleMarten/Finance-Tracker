import '../preview/screens.css'
import { draftStyle } from '../preview/draft'
import { Screen } from '../generated/screens'

export function HomeScreen({ desktop = false, draft = false, primary = '', surface = '', background = '' }) {
  return <Screen screen={0} desktop={desktop} draft={draft && draftStyle(primary, surface, background)} />
}

export function HistoryScreen({ desktop = false, draft = false, primary = '', surface = '', background = '' }) {
  return <Screen screen={1} desktop={desktop} draft={draft && draftStyle(primary, surface, background)} />
}

export function StatsScreen({ desktop = false, draft = false, primary = '', surface = '', background = '' }) {
  return <Screen screen={3} desktop={desktop} draft={draft && draftStyle(primary, surface, background)} />
}

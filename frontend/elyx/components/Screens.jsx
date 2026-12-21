import '../preview/screens.css'
import { Screen } from '../generated/screens'

export function HomeScreen({ desktop = false }) {
  return <Screen screen={0} desktop={desktop} />
}

export function HistoryScreen({ desktop = false }) {
  return <Screen screen={1} desktop={desktop} />
}

export function StatsScreen({ desktop = false }) {
  return <Screen screen={3} desktop={desktop} />
}

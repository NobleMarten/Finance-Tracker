import { toDateInput, todayInput } from '../utils/date'
import { MONTHS_GEN } from '../utils/months'
import ExpenseListDetail from './ExpenseListDetail'

const WEEKDAYS_FULL = [
  'Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота',
]

/** Full day totals come from analytics; operations have their own keyset cursor. */
export default function DayDetail({ day, month, year, total, count, summaryRevision, onEdit, onAddHere, onClose }) {
  const from = new Date(year, month - 1, day)
  const to = new Date(year, month - 1, day + 1)
  const currentYear = new Date().getFullYear()
  const dayShort = `${day} ${MONTHS_GEN[month - 1]}`
  const title = year === currentYear
    ? `${WEEKDAYS_FULL[from.getDay()]}, ${dayShort}`
    : `${dayShort} ${year}`
  const dateInput = toDateInput(from)
  const canAdd = Boolean(onAddHere) && dateInput <= todayInput()

  return (
    <ExpenseListDetail
      title={title}
      filter={{ from: from.toISOString(), to: to.toISOString() }}
      summaryRevision={summaryRevision}
      total={total}
      count={count}
      onEdit={onEdit}
      onClose={onClose}
      footerAction={canAdd && (
        <button
          type="button"
          onClick={() => onAddHere(dateInput)}
          aria-label={`Добавить расход: ${dayShort} ${year}`}
          className="qg-action-btn flex h-[54px] w-full items-center justify-center text-[17px] font-semibold tracking-[-0.01em] transition-[filter,transform] duration-150 hover:brightness-110 active:scale-[0.985] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]"
        >
          Добавить за {dayShort}
        </button>
      )}
    />
  )
}

import { useState, useRef } from 'react'
import { todayInput } from '../utils/date'
import DateChip from './DateChip'
import { parseAmount } from '../utils/expenseAmount'
import ExpenseForm from './ExpenseForm'

/** Body of the «Новый расход» sheet / dialog. */
export default function AddExpense({ onAdd, initialDate, initialAmount, initialDesc, desktop = false }) {
  // initialAmount / initialDesc prefill the form for «Повторить» on the home screen.
  const [amt, setAmt] = useState(() => (initialAmount > 0 ? String(initialAmount) : ''))
  const [desc, setDesc] = useState(initialDesc ?? '')
  const [date, setDate] = useState(() => initialDate ?? todayInput())
  const [busy, setBusy] = useState(false)
  const amountRef = useRef(null)

  const today = todayInput()
  const backdated = date !== today

  const amount = parseAmount(amt)
  const ready = amount !== null

  const submit = async () => {
    if (!ready || busy) return
    setBusy(true)
    try {
      await onAdd({ amount, description: desc, date })
      navigator.vibrate?.(30)
      setAmt('')
      setDesc('')
      setDate(today)
    } catch (e) {
      console.error('add failed:', e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ExpenseForm
      desktop={desktop}
      title="Новый расход"
      amt={amt}
      amountRef={amountRef}
      onAmount={setAmt}
      desc={desc}
      onDesc={setDesc}
      ready={ready}
      busy={busy}
      onSubmit={submit}
      submitLabel="Добавить"
      dateChip={
        <DateChip
          value={date}
          onChange={setDate}
          changed={backdated}
          onReset={() => setDate(today)}
          onAfterClose={() => amountRef.current?.focus({ preventScroll: true })}
        />
      }
    />
  )
}

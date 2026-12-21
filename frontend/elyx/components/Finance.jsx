import { draftStyle } from '../preview/draft'
import { X } from 'lucide-react'
import AddExpense from '../../src/components/AddExpense'
import TxRow from '../../src/components/TxRow'
import { Button } from '../../src/components/ui/button'
import { SectionTitle } from '../../src/components/SectionCard'

// Keep the inspector inputs scalar. These previews never submit to the API.
export function ExpenseEntry({ amount = 0, description = '', desktop = false, draft = false, primary = '', surface = '', background = '' }) {
  const form = <AddExpense initialAmount={amount} initialDesc={description} desktop={desktop} />
  return draft ? <div className="ft-draft" style={draftStyle(primary, surface, background)}>{form}</div> : form
}

export function ExpenseRow({ description = 'Кофе', amount = 320, time = '09:12' }) {
  return <TxRow t={{ description, amount }} meta={time} />
}

export function ActionButton({ label = 'Добавить', variant = 'default', disabled = false }) {
  return <Button variant={variant} disabled={disabled}>{label}</Button>
}

export function SectionHeading({ title = 'Последние операции', meta = '' }) {
  return <SectionTitle title={title} meta={meta} />
}

// DialogContent mounts in a portal. Show its icon separately on the canvas.
export function DialogCloseIcon() {
  return <X size={16} className="text-muted-foreground" />
}

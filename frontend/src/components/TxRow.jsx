import {
  ArrowUpRight, BookOpen, Car, Check, Clapperboard, Coffee, Dumbbell, HeartPulse, House,
  Pill, Repeat2, Shirt, ShoppingBag, ShoppingBasket, Smartphone, Ticket, TrainFront, Utensils,
} from 'lucide-react'
import { fmtTime, titleOf } from '../utils/format'
import { getCategoryMeta } from '../utils/categoryIcon'
import MoneyAmount from './MoneyAmount'
import { cn } from '@/lib/utils'

const ICONS = {
  cinema: Clapperboard,
  entertainment: Ticket,
  subscription: Repeat2,
  pharmacy: Pill,
  health: HeartPulse,
  clothing: Shirt,
  fitness: Dumbbell,
  books: BookOpen,
  home: House,
  mobile: Smartphone,
  coffee: Coffee,
  groceries: ShoppingBasket,
  transit: TrainFront,
  dining: Utensils,
  taxi: Car,
  shopping: ShoppingBag,
  neutral: ArrowUpRight,
}

export function CategoryTile({ title, meta = getCategoryMeta(title), size = 39, rounded = 13, iconSize = 20, className }) {
  const Icon = ICONS[meta.key] ?? ArrowUpRight
  return (
    <span
      aria-hidden="true"
      className={cn('qg-category-tile flex flex-shrink-0 items-center justify-center', className)}
      style={{
        width: size,
        height: size,
        borderRadius: rounded,
        backgroundColor: meta.bg,
        border: `1px solid ${meta.border}`,
        color: meta.fg,
      }}
    >
      <Icon size={iconSize} strokeWidth={1.9} />
    </span>
  )
}

export function ExpenseTile({ title, selected }) {
  if (selected === undefined) return <CategoryTile title={title} />
  return (
    <span aria-hidden="true" className="grid h-[39px] w-[39px] shrink-0 place-items-center">
      <span className={cn('grid h-6 w-6 place-items-center rounded-full border',
        selected ? 'border-transparent bg-[var(--qg-accent)] text-[var(--qg-base)]' : 'border-[var(--qg-quiet)]')}>
        {selected && <Check size={16} strokeWidth={3} />}
      </span>
    </span>
  )
}

/** One QuietGlass expense row: 39px category tile · title + meta · signed amount. */
export default function TxRow({ t, onClick, meta, signed = true, divider = false, className, selected }) {
  const untitled = !t.description?.trim()
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        'qg-tx-row relative flex w-full items-center gap-3 rounded-2xl py-2.5 text-left transition-colors duration-150 hover:bg-white/[0.04] active:bg-white/[0.07] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]',
        selected && 'bg-[var(--accent-soft)] hover:bg-[var(--accent-soft)]',
        className,
      )}
    >
      {divider && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0"
          style={{ left: 51, borderTop: '1px solid var(--qg-divider)' }}
        />
      )}
      <ExpenseTile title={t.description} selected={selected} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span
          className={cn(
            'truncate text-[15px] font-semibold leading-snug tracking-[-0.01em]',
            untitled ? 'text-[var(--qg-quiet)]' : 'text-[var(--qg-primary)]',
          )}
        >
          {titleOf(t)}
        </span>
        <span className="mt-0.5 truncate text-[12px] font-medium tabular-nums tracking-[-0.01em] text-[var(--qg-quiet)]">
          {meta ?? fmtTime(t.ts)}
        </span>
      </span>
      <MoneyAmount
        rub={t.amount}
        signed={signed}
        className="whitespace-nowrap pl-2 text-[16px] font-semibold tracking-[-0.02em] text-[var(--qg-primary)]"
      />
    </button>
  )
}

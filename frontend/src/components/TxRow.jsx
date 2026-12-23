import {
  ArrowUpRight, BookOpen, Car, Clapperboard, Coffee, Dumbbell, HeartPulse, House,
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

export function CategoryTile({ title, size = 39, rounded = 13, className }) {
  const meta = getCategoryMeta(title)
  const Icon = ICONS[meta.key] ?? ArrowUpRight
  return (
    <span
      aria-hidden="true"
      className={cn('flex flex-shrink-0 items-center justify-center', className)}
      style={{
        width: size,
        height: size,
        borderRadius: rounded,
        background: meta.bg,
        border: `1px solid ${meta.border}`,
        color: meta.fg,
      }}
    >
      <Icon className="h-[20px] w-[20px]" strokeWidth={1.9} />
    </span>
  )
}

/** One QuietGlass expense row: 39px category tile · title + meta · signed amount. */
export default function TxRow({ t, onClick, meta, signed = true, divider = false, className }) {
  const untitled = !t.description?.trim()
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'qg-tx-row relative flex w-full items-center gap-3 rounded-2xl py-2.5 text-left transition-colors duration-150 hover:bg-white/[0.04] active:bg-white/[0.07] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--qg-accent)]',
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
      <CategoryTile title={t.description} />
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

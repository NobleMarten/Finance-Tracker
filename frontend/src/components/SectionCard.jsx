import { cn } from '@/lib/utils'

/** Icon tile + bold title — QuietGlass dark section header. */
export function SectionTitle({ icon: Icon, title, meta, size = 34, className }) {
  return (
    <div className={cn('flex min-w-0 items-center gap-2.5', className)}>
      {Icon && (
        <span
          className="flex flex-shrink-0 items-center justify-center rounded-[12px] border border-white/[0.08] bg-white/[0.06] text-[var(--qg-accent)]"
          style={{ width: size, height: size }}
        >
          <Icon className="h-4 w-4" strokeWidth={2.1} />
        </span>
      )}
      <div className="min-w-0">
        <h2 className="truncate text-[16px] font-bold tracking-[-0.02em] text-[var(--qg-primary)]">{title}</h2>
        {meta && <div className="truncate text-[12px] font-medium text-[var(--qg-quiet)]">{meta}</div>}
      </div>
    </div>
  )
}

/** QuietGlass card for a screen section. */
export default function SectionCard({ icon, title, meta, action, children, className, bodyClassName }) {
  return (
    <section className={cn('qg-glass-card', className)}>
      <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-4">
        <SectionTitle icon={icon} title={title} meta={meta} />
        {action && <div className="flex flex-shrink-0 items-center gap-2">{action}</div>}
      </div>
      <div className={cn('px-4 pb-4', bodyClassName)}>{children}</div>
    </section>
  )
}

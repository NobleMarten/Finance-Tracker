import { forwardRef } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[16px] text-sm font-semibold transition-[background-color,filter,transform,opacity] duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--qg-accent)] disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'qg-action-btn hover:brightness-110',
        destructive: 'border border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger)] hover:brightness-110',
        outline: 'border border-white/[0.12] bg-white/[0.045] text-[var(--qg-primary)] hover:bg-white/[0.09]',
        secondary: 'bg-white/[0.07] text-[var(--qg-primary)] hover:bg-white/[0.12]',
        ghost: 'text-[var(--qg-secondary)] hover:bg-white/[0.07] hover:text-[var(--qg-primary)]',
        link: 'text-[var(--qg-accent)] underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-11 px-5',
        sm: 'h-9 rounded-xl px-3 text-[13px]',
        lg: 'h-[54px] rounded-[18px] px-6 text-[16px]',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export const Button = forwardRef(function Button({ className, variant, size, asChild = false, ...props }, ref) {
  const Comp = asChild ? Slot : 'button'
  return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
})

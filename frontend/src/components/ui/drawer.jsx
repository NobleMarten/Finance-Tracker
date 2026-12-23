import { forwardRef } from 'react'
import { Drawer as DrawerPrimitive } from 'vaul'
import { cn } from '@/lib/utils'

export function Drawer({ shouldScaleBackground = false, ...props }) {
  return <DrawerPrimitive.Root shouldScaleBackground={shouldScaleBackground} {...props} />
}

export const DrawerPortal = DrawerPrimitive.Portal
export const DrawerClose = DrawerPrimitive.Close

export const DrawerOverlay = forwardRef(function DrawerOverlay({ className, ...props }, ref) {
  return (
    <DrawerPrimitive.Overlay
      ref={ref}
      className={cn('fixed inset-0 z-50 bg-[#0b091c]/65', className)}
      {...props}
    />
  )
})

export const DrawerContent = forwardRef(function DrawerContent({ className, children, ...props }, ref) {
  return (
    <DrawerPortal>
      <DrawerOverlay />
      <DrawerPrimitive.Content
        ref={ref}
        className={cn(
          'qg-sheet fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[94dvh] w-full max-w-md flex-col rounded-t-[30px] border-x border-t border-white/[0.08] text-[var(--qg-primary)] outline-none',
          className,
        )}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        {...props}
      >
        <div className="mx-auto mt-2.5 h-1 w-11 flex-shrink-0 rounded-full bg-white/25" />
        {children}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  )
})

export const DrawerTitle = forwardRef(function DrawerTitle({ className, ...props }, ref) {
  return <DrawerPrimitive.Title ref={ref} className={cn('text-lg font-bold tracking-tight text-[var(--qg-primary)]', className)} {...props} />
})

export const DrawerDescription = forwardRef(function DrawerDescription({ className, ...props }, ref) {
  return <DrawerPrimitive.Description ref={ref} className={cn('text-sm text-[var(--qg-secondary)]', className)} {...props} />
})

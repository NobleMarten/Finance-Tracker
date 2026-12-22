import { useLayoutEffect, useRef } from 'react'
import { useIsDesktop } from '@/hooks/useMediaQuery'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer'
import { cn } from '@/lib/utils'

/**
 * One form container, two shapes: a bottom sheet on the phone, a centred
 * Dialog on desktop. Always mounted while `open`; closing goes through
 * onOpenChange(false) so the caller owns the state.
 */
export default function ResponsiveSheet({
  open, onOpenChange, title, description, children, className, dialogClassName, sheetClassName,
  dismissible = true, repositionInputs = false,
}) {
  const isDesktop = useIsDesktop()
  // These controlled sheets open from many buttons, without a Radix Trigger.
  const opener = useRef(null)
  useLayoutEffect(() => {
    if (open) opener.current = document.activeElement
  }, [open])
  const restoreFocus = event => {
    event.preventDefault()
    if (!opener.current?.isConnected || opener.current === document.body ||
        opener.current.closest('[data-state="closed"][role="dialog"], [inert]')) return
    opener.current.focus({ preventScroll: true })
  }

  // The calendar portals to <body>, i.e. "outside" this modal: clicks and
  // Escape there belong to the calendar, not to us.
  const inPicker = (e) => Boolean(
    document.querySelector('[data-overlay="datepicker"]') ||
    e?.target?.closest?.('[data-overlay="datepicker"]'),
  )
  const guardOutside = (e) => { if (!dismissible || inPicker(e)) e.preventDefault() }
  // Radix's document capture listener can still belong to the previous
  // sheet when focus enters or leaves a nested dialog. For keys inside a
  // dialog defer dismissal to the focused dialog's local handler below.
  const guardEscape = event => {
    if (!dismissible || inPicker(event) || event.target.closest?.('[role="dialog"]')) event.preventDefault()
  }

  const focusExpense = event => {
    const input = event.target.querySelector('[data-expense-amount]')
    if (!input) return
    event.preventDefault()
    const target = isDesktop ? input : event.target
    target.focus({ preventScroll: true })
  }

  const handleKeyDown = event => {
    if (event.key !== 'Escape' || !open || !dismissible) return
    if (event.target.closest('[role="dialog"]') !== event.currentTarget || inPicker(event)) return
    event.preventDefault()
    event.stopPropagation()
    onOpenChange(false)
  }

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className={cn(className, dialogClassName)}
          onInteractOutside={guardOutside}
          onEscapeKeyDown={guardEscape}
          onKeyDown={handleKeyDown}
          onOpenAutoFocus={focusExpense}
          onCloseAutoFocus={restoreFocus}
        >
          <DialogTitle className="sr-only">{title}</DialogTitle>
          <DialogDescription className="sr-only">{description ?? title}</DialogDescription>
          {children}
        </DialogContent>
      </Dialog>
    )
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange} dismissible={dismissible} repositionInputs={repositionInputs}>
      <DrawerContent
        className={cn(className, sheetClassName)}
        onInteractOutside={guardOutside}
        onEscapeKeyDown={guardEscape}
        onKeyDown={handleKeyDown}
        onOpenAutoFocus={focusExpense}
        onCloseAutoFocus={restoreFocus}
      >
        <DrawerTitle className="sr-only">{title}</DrawerTitle>
        <DrawerDescription className="sr-only">{description ?? title}</DrawerDescription>
        {children}
      </DrawerContent>
    </Drawer>
  )
}

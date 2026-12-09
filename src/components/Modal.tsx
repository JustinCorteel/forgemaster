import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'

interface Props {
  title: string
  children: ReactNode
  actions: ReactNode
  /** Called on Escape. Omit to make the dialog require an explicit choice. */
  onEscape?: () => void
  tone?: 'default' | 'danger'
  wide?: boolean
}

/** Parchment dialog with a dimmed backdrop. Focus moves into it and stays there. */
export function Modal({ title, children, actions, onEscape, tone = 'default', wide = false }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  // The parent re-renders ~10 times per second; keep the latest handler without re-running the effect.
  const escapeRef = useRef(onEscape)
  useLayoutEffect(() => {
    escapeRef.current = onEscape
  })

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const dialog = ref.current
    dialog?.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && escapeRef.current) {
        e.preventDefault()
        escapeRef.current()
      }
      if (e.key === 'Tab' && dialog) {
        const focusables = dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), textarea, select, [tabindex]:not([tabindex="-1"])',
        )
        if (!focusables.length) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      previous?.focus?.()
    }
  }, [])

  return (
    <div className="modal-backdrop">
      <div
        ref={ref}
        className={`modal modal--${tone}${wide ? ' modal--wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <h2 className="modal__title" id="modal-title">
          {title}
        </h2>
        <div className="modal__content">{children}</div>
        <div className="modal__actions">{actions}</div>
      </div>
    </div>
  )
}

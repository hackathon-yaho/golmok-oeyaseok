import { useEffect, useId, useRef, type ReactNode } from 'react'
import { CloseIcon } from './icons'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
}

/** 폰에서는 아래에서 올라오는 판, PC에서는 가운데 창이다. 그리는 동안 열려 있다. */
export function Dialog({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className="mx-auto mt-auto mb-0 max-h-[88dvh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-white text-ink open:animate-rise sm:my-auto sm:max-w-md sm:rounded-2xl"
    >
      <div className="safe-bottom">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-white px-5 pt-4 pb-2">
          <h2 id={titleId} className="font-sign text-xl md:text-2xl">
            {title}
          </h2>
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className="-mr-2 grid size-11 place-items-center rounded-lg text-muted hover:text-ink"
          >
            <CloseIcon />
          </button>
        </div>
        <div className="px-5 pb-6">{children}</div>
      </div>
    </dialog>
  )
}

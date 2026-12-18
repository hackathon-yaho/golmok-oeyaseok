import { useEffect, useId, useRef, type ReactNode } from 'react'
import { CloseIcon } from './icons'

interface Props {
  title: string
  onClose: () => void
  /** 폰에서도 아래가 아니라 가운데에 띄운다 */
  isCentered?: boolean
  children: ReactNode
}

/** 폰에서는 아래에서 올라오는 창, PC에서는 가운데 창이다. 그리는 동안 열려 있다. */
export function Dialog({ title, onClose, isCentered = false, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) {
      dialog.showModal()
      // 닫기 단추가 아니라 창에 초점을 둔다. 단추에 테두리가 생기지 않고 제목부터 읽힌다.
      dialog.focus()
    }
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className={`mx-auto ${isCentered ? 'my-auto' : 'mt-auto mb-2.5'} max-h-[88dvh] w-[calc(100%-1.25rem)] max-w-[23.125rem] overflow-y-auto rounded-3xl bg-white text-[1.0625rem] whitespace-normal text-ink outline-0 open:animate-rise md:my-auto`}
    >
      <div className="px-6 pt-5 pb-5">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-xl leading-snug font-bold">
            {title}
          </h2>
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className="-mr-3 grid size-11 shrink-0 place-items-center text-muted hover:text-ink"
          >
            <CloseIcon />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

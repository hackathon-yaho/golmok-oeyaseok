import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { SendIcon } from './icons'
import { ErrorText } from './ui'

interface Props {
  label: string
  isPending: boolean
  error: Error | null
  onSend: (text: string) => Promise<unknown>
  shouldFocus?: boolean
  maxLength?: number
  /** 넣는 칸 위에 붙일 것 */
  children?: ReactNode
}

/** 화면 맨 아래에 붙어 있는 한 줄 쓰기. 댓글과 대화가 함께 쓴다. */
export function Composer({ label, isPending, error, onSend, shouldFocus, maxLength = 300, children }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')

  useEffect(() => {
    if (shouldFocus) input.current?.focus()
  }, [shouldFocus])

  function submit(event: FormEvent) {
    event.preventDefault()
    const body = text.trim()
    if (!body || isPending) return
    setText('')
    // 보내지 못하면 쓴 글을 되돌려 놓는다.
    onSend(body).catch(() => setText(body))
  }

  return (
    <form
      onSubmit={submit}
      className="safe-bottom sticky bottom-0 -mx-6 mt-auto border-t border-rule bg-white px-4 pt-2"
    >
      {children}
      <ErrorText error={error} />
      <div className="mb-2 flex items-center rounded-full bg-chalk pr-1.5 pl-5 focus-within:shadow-[inset_0_0_0_2px_var(--color-ink)]">
        <input
          ref={input}
          aria-label={label}
          placeholder={label}
          autoComplete="off"
          enterKeyHint="send"
          maxLength={maxLength}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="min-h-12 min-w-0 flex-1 bg-transparent text-base outline-0 placeholder:text-muted"
        />
        <button
          type="submit"
          aria-label="보내기"
          disabled={!text.trim() || isPending}
          className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-white disabled:bg-transparent disabled:text-faint"
        >
          <SendIcon className="size-5" />
        </button>
      </div>
    </form>
  )
}

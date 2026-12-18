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
  /** 넣는 칸 왼쪽에 붙일 것 */
  leading?: ReactNode
  /** 넣는 칸 위에 붙일 것 */
  children?: ReactNode
}

/** 아래 메뉴 위에 붙어 있는 한 줄 쓰기. 폰에서 쓰는 동안에는 메뉴가 사라지고 맨 아래로 내려온다. */
export function Composer({
  label,
  isPending,
  error,
  onSend,
  shouldFocus,
  maxLength = 300,
  leading,
  children,
}: Props) {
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
      className="above-nav sticky -mx-6 mt-auto border-t border-rule bg-white px-4 pt-2 max-md:has-[[data-composer]:focus]:bottom-0"
    >
      {children}
      <ErrorText error={error} />
      <div className="mb-2 flex items-center gap-2">
        {leading}
        <div className="flex min-w-0 flex-1 items-center rounded-full bg-chalk pr-1.5 pl-5 focus-within:shadow-[inset_0_0_0_2px_var(--color-ink)]">
        <input
          ref={input}
          data-composer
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
          className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-white disabled:bg-transparent disabled:text-faint"
        >
          <SendIcon className="size-5" />
        </button>
        </div>
      </div>
    </form>
  )
}

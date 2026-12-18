import { useId, useState, type FormEvent } from 'react'
import { useMailAddress, useSaveMail } from '../api/queries'
import { Button, ErrorText, Panel, SectionTitle } from './ui'

interface Props {
  /** 사장님 화면이면 가게, 서울시 화면이면 null */
  shopId: string | null
  description: string
}

export function MailBox({ shopId, description }: Props) {
  const inputId = useId()
  const saved = useMailAddress(shopId)
  const save = useSaveMail(shopId)
  const [email, setEmail] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    save.mutate(email.trim(), { onSuccess: () => setEmail('') })
  }

  return (
    <Panel className="p-4 md:p-5">
      <SectionTitle>메일로 받기</SectionTitle>
      <p className="mt-1 text-[0.9375rem] text-muted">{description}</p>
      <form onSubmit={submit} className="mt-3 flex flex-col gap-2 sm:flex-row">
        <label htmlFor={inputId} className="sr-only">
          메일 주소
        </label>
        <input
          id={inputId}
          type="email"
          required
          autoComplete="email"
          placeholder="name@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="min-h-12 w-full min-w-0 flex-1 rounded-lg border border-rule bg-white px-4 placeholder:text-muted/70"
        />
        <Button type="submit" tone="outline" disabled={save.isPending}>
          받기
        </Button>
      </form>
      {saved && (
        <p role="status" className="mt-2 text-sm font-medium text-grass-dark">
          {saved} 주소로 보냅니다.
        </p>
      )}
      <ErrorText error={save.error} />
    </Panel>
  )
}

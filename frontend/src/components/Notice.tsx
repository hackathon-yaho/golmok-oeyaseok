import type { ReactNode } from 'react'
import { Button } from './ui'

export function Notice({ children }: { children: ReactNode }) {
  return <div className="px-4 py-10 md:py-14 text-center text-muted">{children}</div>
}

interface QueryState {
  error: Error | null
  refetch: () => unknown
}

/** 받는 중이거나 받지 못했을 때 화면 자리에 보인다. */
export function Pending({ error, refetch }: QueryState) {
  if (!error) return <Notice>불러오는 중</Notice>
  return (
    <Notice>
      <p role="alert">{error.message}</p>
      <Button tone="outline" className="mt-4" onClick={() => void refetch()}>
        다시 시도
      </Button>
    </Notice>
  )
}

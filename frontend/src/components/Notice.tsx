import type { ReactNode } from 'react'
import { Button } from './ui'

export function Notice({ children }: { children: ReactNode }) {
  return <div className="py-12 text-center text-muted">{children}</div>
}

interface QueryState {
  error: Error | null
  refetch: () => unknown
}

/** 예상하지 못한 오류로 화면을 그리지 못할 때. 개발용 오류 글 대신 다시 여는 단추를 보인다. */
export function Crashed() {
  return (
    <Notice>
      <p role="alert">화면을 열지 못했어요.</p>
      <Button tone="sub" className="mt-4" onClick={() => location.assign('/')}>
        처음으로
      </Button>
    </Notice>
  )
}

/** 받는 중이거나 받지 못했을 때 화면 자리에 보인다. */
export function Pending({ error, refetch }: QueryState) {
  if (!error) return <Notice>불러오는 중</Notice>
  return (
    <Notice>
      <p role="alert">{error.message}</p>
      <Button tone="sub" className="mt-4" onClick={() => void refetch()}>
        다시 시도
      </Button>
    </Notice>
  )
}

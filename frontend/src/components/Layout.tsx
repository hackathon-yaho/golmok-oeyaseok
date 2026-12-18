import { Outlet } from 'react-router'
import { useDemo } from '../api/queries'
import { DemoBar } from './DemoBar'
import { Notice } from './Notice'

/** 시연을 먼저 연 다음 화면을 그린다. 그 전에 다른 것을 부르면 서버가 방문자를 모른다. */
export function Layout() {
  const { data: demo, error, refetch } = useDemo()

  if (!demo) {
    return error ? (
      <Notice>
        <p>{error.message}</p>
        <button type="button" onClick={() => void refetch()} className="mt-3 underline">
          다시 시도
        </button>
      </Notice>
    ) : (
      <Notice>불러오는 중</Notice>
    )
  }

  return (
    <>
      <DemoBar demo={demo} />
      <main className="mx-auto max-w-5xl px-4 py-6">
        <Outlet />
      </main>
    </>
  )
}

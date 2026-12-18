import { Outlet } from 'react-router'
import { useDemo } from '../api/queries'
import { DemoBar } from './DemoBar'
import { Pending } from './Notice'
import { RoleNav } from './RoleNav'
import { TourBar, TourProvider } from './Tour'

/** 시연을 먼저 연 다음 화면을 그린다. 그 전에 다른 것을 부르면 서버가 방문자를 모른다. */
export function Layout() {
  const demo = useDemo()
  if (!demo.data) return <Pending {...demo} />

  return (
    <TourProvider>
      <DemoBar demo={demo.data} />
      {/* 폰에서는 아래에 붙고, PC에서는 시연 띠 밑에 놓인다. */}
      <div className="fixed inset-x-0 bottom-0 z-20 md:static">
        <TourBar />
        <RoleNav />
      </div>
      <main>
        <Outlet />
      </main>
    </TourProvider>
  )
}

/** 첫 화면을 뺀 나머지 화면의 폭과 여백 */
export function PageFrame() {
  return (
    <div className="tab-space mx-auto max-w-6xl px-4 pt-6 md:px-6 md:pt-9">
      <Outlet />
    </div>
  )
}
